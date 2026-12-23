package com.smitnk.creator;

import java.io.*;

final class ExportIO {
    private static int number(RandomAccessFile file) throws IOException {
        return Integer.reverseBytes(file.readInt());
    }
    static void inspect(File file, String name, long length) throws IOException {
        if(length<64 || file.length()!=length) throw new IOException("Incomplete export");
        try(RandomAccessFile in=new RandomAccessFile(file,"r")){
            if(name.endsWith(".glb")){
                if(number(in)!=0x46546c67 || number(in)!=2 || number(in)!=length)
                    throw new IOException("Bad GLB header");
                int json=number(in);
                if(json<=0 || (json&3)!=0 || json+28L>=length || number(in)!=0x4e4f534a)
                    throw new IOException("Bad GLB JSON chunk");
                in.seek(20L+json);
                int bin=number(in);
                if(bin<=0 || (bin&3)!=0 || json+bin+28L!=length || number(in)!=0x004e4942)
                    throw new IOException("Bad GLB geometry chunk");
            }else{
                byte[] magic=new byte[7];in.readFully(magic);
                String prefix=new String(magic,"US-ASCII");
                if(!(name.endsWith(".blend")&&prefix.equals("BLENDER")) &&
                   !(name.endsWith(".fbx")&&prefix.equals("Kaydara"))) throw new IOException("Unknown format");
            }
        }
    }
    static void copy(File draft,OutputStream target) throws IOException{
        if(target==null)throw new IOException("Storage is unavailable");
        try(OutputStream out=target;InputStream in=new FileInputStream(draft)){
            byte[] buf=new byte[65536];int n;
            while((n=in.read(buf))!=-1)out.write(buf,0,n);
            out.flush();
        }
    }
    static void verify(File draft,InputStream saved) throws IOException {
        if(saved==null)throw new IOException("Cannot read back export");
        try(DataInputStream actual=new DataInputStream(new BufferedInputStream(saved));
            InputStream expect=new FileInputStream(draft)){
            byte[] a=new byte[65536],b=new byte[a.length];int n;
            long count=0;
            while((n=expect.read(a))!=-1){
                actual.readFully(b,0,n);
                for(int i=0;i<n;i++)if(a[i]!=b[i])throw new IOException("Content mismatch");
                count+=n;
            }
            if(count==0||actual.read()!=-1)throw new IOException("Size mismatch");
        }
    }
}
