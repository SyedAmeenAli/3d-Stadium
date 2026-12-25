import sys
from PIL import Image
o,c,w,*f=sys.argv[1:]; c=int(c); w=int(w); im=[Image.open('shots/'+n+'.jpg') for n in f]; h=int(w*im[0].height/im[0].width)
s=Image.new('RGB',(c*w,-(-len(im)//c)*h))
for i,x in enumerate(im): s.paste(x.resize((w,h),Image.LANCZOS),((i%c)*w,i//c*h))
s.save('shots/'+o+'.jpg',quality=90)
