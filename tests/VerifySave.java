package com.smitnk.creator;
import java.io.*;
import java.nio.file.*;
public class VerifySave {
    public static void main(String[] args)throws Exception {
        for(String path:args){
            File src=new File(path);
            ExportIO.inspect(src,src.getName(),src.length());
            File dest=File.createTempFile("copy","test");
            ExportIO.copy(src,new FileOutputStream(dest));
            ExportIO.verify(src,new FileInputStream(dest));
            byte[] bytes=Files.readAllBytes(dest.toPath());
            for(int len:new int[]{0,bytes.length-1,bytes.length}){
                if(len==bytes.length)bytes[len-1]^=1;
                try{ExportIO.verify(src,new ByteArrayInputStream(bytes,0,len));throw new AssertionError();}
                catch(IOException ok){}
            }
            dest.delete();
            System.out.println("Readback passed, empty, truncated and modified copies rejected: "+path);
        }
    }
}
