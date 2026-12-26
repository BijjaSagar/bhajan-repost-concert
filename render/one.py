import sys; from cfg import *
n=sys.argv[1]; m=sys.argv[2]
b,c=phone(n) if m=='m' else S_[n]
if len(sys.argv)>3: render(n,b*B,c,frames=[int(x) for x in sys.argv[3].split(',')],mode=m)
else: render(n,b*B,c,out=f'{D}v/{n}',mode=m)
