"use strict";
const {test}=require("node:test");
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
const {execFileSync}=require("node:child_process");
test("World text preserves styles, animated glyphs, layout and reloads",()=>{
 const patch=fs.readFileSync(require.resolve("../scripts/patch-entity-cpu.js"),"utf8");
 const layout=patch.split("const layout = `")[1].split("`;")[0];
 const src=`
class Labels {
  interface FormattedCharSink { boolean accept(int p, Style s,int c); }
  interface FormattedCharSequence { boolean accept(FormattedCharSink s); }
  record Style(boolean isObfuscated) {}
  interface PreparedText {}
  class PreparedTextBuilder implements PreparedText {
    StringBuilder chars=new StringBuilder();
    PreparedTextBuilder(float x,float y,int c,int bg,boolean s,boolean e){}
    boolean accept(int p,Style s,int c){chars.appendCodePoint(c);return true;}
  }
  PreparedText prepareText(FormattedCharSequence t,float x,float y,int c,boolean s,boolean e,int bg) {
    throw new AssertionError();
  }
  ${layout}
  static Style normal=new Style(false);
  String value="abc";
  Style style=normal;
  PreparedText label(int color) {
    return prepareWorldText(sink->{
      for(int i=0;i<value.length();i++) sink.accept(i,style,value.charAt(i));
      return true;
    },0,0,color,false,false,0);
  }
  void check(boolean b){if(!b)throw new AssertionError();}
  void run(){
    PreparedText first=label(1);
    check(first==label(1));
    check(first!=label(2));
    value="abd";
    check(first!=label(1));
    value="Aa"; first=label(1); value="BB"; check(first!=label(1));
    first=label(1); style=new Style(false); check(first!=label(1));
    first=label(1); invalidateWorldText(); check(first!=label(1));
    style=new Style(true); check(label(1)!=label(1));
    style=normal; value="X".repeat(120);
    check(((PreparedTextBuilder)label(1)).chars.toString().equals(value));
    check(label(1)!=label(1));
    value="OK"; check(label(1)==label(1));
  }
  public static void main(String[] args){new Labels().run();}
}`;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"labels-")),file=path.join(dir,"Labels.java");
 try{fs.writeFileSync(file,src);execFileSync("java",[file],{timeout:45000});}
 finally{fs.unlinkSync(file);fs.rmdirSync(dir);}
});
