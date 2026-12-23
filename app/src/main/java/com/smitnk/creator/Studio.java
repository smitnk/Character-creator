package com.smitnk.creator;

import android.app.*;
import android.net.Uri;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.database.Cursor;
import android.os.*;
import android.content.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import android.widget.FrameLayout;

public class Studio extends Activity {
    private static final String ROOT="https://studio.invalid/";
    private WebView web;
    private ValueCallback<android.net.Uri[]> upload;
    private final File draft(){return new File(getFilesDir(),"pending-export.bin");}
    private OutputStream writing;
    private volatile boolean picking;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff12121d);
        getWindow().setNavigationBarColor(0xff12121d);
        web=new WebView(this);
        web.setBackgroundColor(0xff12121d);
        FrameLayout root=new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v,i)->{
            if(Build.VERSION.SDK_INT>=30){
                android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(b.left,b.top,b.right,b.bottom);
            }
            return i.consumeSystemWindowInsets();
        });
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false); s.setAllowFileAccess(false);
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<android.net.Uri[]> cb,FileChooserParams params){
                if(upload!=null)upload.onReceiveValue(null);
                upload=cb;
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),72);}
                catch(ActivityNotFoundException e){upload=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                String url=req.getUrl().toString();
                String path=req.getUrl().getPath().substring(1);
                if(url.startsWith(ROOT)&&path.matches("[a-zA-Z0-9_.-]+"))try {
                    String mime=path.endsWith(".html")?"text/html":path.endsWith(".js")?"application/javascript":
                    path.endsWith(".css")?"text/css":path.endsWith(".webp")?"image/webp":path.endsWith(".png")?"image/png":path.endsWith(".jpg")?"image/jpeg":"application/octet-stream";
                    return new WebResourceResponse(mime,null,getAssets().open(path));
                }catch(IOException ignored){}
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new Save(),"Android");
        web.loadUrl(ROOT+"index.html");
    }
    public class Save {
        @JavascriptInterface public synchronized boolean begin(){
            if(picking)return false;
            try{
                if(writing!=null)writing.close();
                writing=new BufferedOutputStream(new FileOutputStream(draft()));
                return true;
            }catch(IOException e){return false;}
        }
        @JavascriptInterface public synchronized boolean append(String chunk){
            if(writing==null)return false;
            try{writing.write(Base64.decode(chunk,Base64.NO_WRAP));return true;}
            catch(Exception e){return false;}
        }
        @JavascriptInterface public synchronized boolean finish(String name,int size){
            if(writing==null)return false;
            try{writing.close();writing=null;}catch(IOException e){return false;}
            try{ExportIO.inspect(draft(),name,size);}catch(IOException e){return false;}
            picking=true;
            if(Build.VERSION.SDK_INT>=29){
                new Thread(()->downloads(name),"verified-download").start();
            }else runOnUiThread(()->{
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name);
                try{startActivityForResult(intent,71);}catch(ActivityNotFoundException e){done("No document picker available");}
            });
            return true;
        }
    }
    private void downloads(String name){
        if(Build.VERSION.SDK_INT<29)return;
        Uri uri=null;
        ContentResolver resolver=getContentResolver();
        try{
            ContentValues row=new ContentValues();
            row.put(MediaStore.MediaColumns.DISPLAY_NAME,name);
            row.put(MediaStore.MediaColumns.MIME_TYPE,name.endsWith(".glb")?"model/gltf-binary":"application/octet-stream");
            row.put(MediaStore.MediaColumns.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS+"/Character Creator");
            row.put(MediaStore.MediaColumns.IS_PENDING,1);
            uri=resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,row);
            if(uri==null)throw new IOException("No destination");
            transfer(uri);
            try(Cursor c=resolver.query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                if(c!=null&&c.moveToFirst())name=c.getString(0);
            }
            row.clear();row.put(MediaStore.MediaColumns.IS_PENDING,0);
            if(resolver.update(uri,row,null,null)!=1)throw new IOException("Could not publish file");
        }catch(Exception ex){
            if(uri!=null)try{resolver.delete(uri,null,null);}catch(Exception ignored){}
            done("Save failed. Free some storage and export again.");
            return;
        }
        draft().delete();
        done("Verified in Downloads / Character Creator / "+name);
    }
    private void transfer(Uri uri)throws IOException{
        ContentResolver resolver=getContentResolver();
        ExportIO.copy(draft(),resolver.openOutputStream(uri,"w"));
        ExportIO.verify(draft(),resolver.openInputStream(uri));
    }
    private void done(String msg){
        picking=false;
        runOnUiThread(()->{
            Toast.makeText(getApplicationContext(),msg,Toast.LENGTH_LONG).show();
            if(!isDestroyed())web.evaluateJavascript("window.finishedSave?.()",null);
        });
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==72&&upload!=null){
            android.net.Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            upload.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new android.net.Uri[]{uri}:null);
            upload=null;return;
        }
        if(code!=71)return;
        if(result!=RESULT_OK||data==null||data.getData()==null){done("Save cancelled");return;}
        new Thread(()->{
            try{transfer(data.getData());}
            catch(Exception e){done("Could not verify save. Choose local storage and retry.");return;}
            draft().delete();done("Character verified and saved");
        }).start();
    }
    @Override public void onBackPressed(){web.evaluateJavascript("window.dismiss?.() || false",v->{if(!"true".equals(v))finish();});}
    @Override public void onDestroy(){web.destroy();super.onDestroy();}
}
