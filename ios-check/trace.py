import re
p='node_modules/expo-gl/ios/GLView.swift';s=open(p).read()
s=s.replace("  override func removeFromSuperview() {\n","  override func removeFromSuperview() {\n    NSLog(\"JARGL removed %d\", Int(glContext.contextId))\n",1)
s=s.replace("  override func layoutSubviews() {\n","  override func layoutSubviews() {\n    NSLog(\"JARGL layout %d %f %f\", Int(glContext.contextId), frame.size.width, frame.size.height)\n",1)
s=s.replace("      // Resolve multisampling and present\n","      NSLog(\"JARGL blit %d msaa %x view\", Int(glContext.contextId), glCheckFramebufferStatus(GLenum(GL_FRAMEBUFFER)))\n",1)
s=s.replace("          self.eaglContext.presentRenderbuffer(Int(GL_RENDERBUFFER))","          let ok = self.eaglContext.presentRenderbuffer(Int(GL_RENDERBUFFER)); NSLog(\"JARGL present %d %d err %x\", Int(self.glContext.contextId), ok ? 1 : 0, glGetError())",1)
assert s.count('JARGL')==4
open(p,'w').write(s)
