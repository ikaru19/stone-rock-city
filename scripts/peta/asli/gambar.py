from muat import *; from lipat import ke; from PIL import Image,ImageDraw,ImageFont
import re,json,sys,os
BOX=[[-381.25,-84.375,-306.25,159.375],[-306.25,-125,187.5,146.875],[-237.5,-212.5,187.5,-125],[187.5,-59.375,331.25,18.75],[187.5,81.25,331.25,146.875]]
inn=lambda x,z:any(a<x<c and b<z<d for a,b,c,d in BOX)
W=[w for w in jalan() if w['h'] not in('footway','track','service','path')]
for w in W: w['q']=[tuple(map(float,p)) for p in ke(w['p'])]
T=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../src/layout.ts')).read(); OLD=[(m[1],m[2],json.loads(m[3])) for m in re.finditer(r"\{ id: '\w+', name: '([^']+)', kind: '(\w+)'.*?pts: (\[\[.*?\]\])",T)]
big=('trunk','primary','primary_link'); mid=('secondary','tertiary','secondary_link')
def peta(fn,x0,z0,x1,z1,size,f=1,label=()):
    w=int(size*(x1-x0)/(z1-z0)); im=Image.new('RGB',(w,size),'#eef0dc'); d=ImageDraw.Draw(im); k=size/(z1-z0); X=lambda p:((p[0]-x0)*k,(p[1]-z0)*k)
    for hs,wd,col in ((None,1*f,'#a89e8c'),(mid,3*f,'#e0912f'),(big,5*f,'#c4281c')):
        for r in W:
            if (hs is None and r['h'] in big+mid) or (hs and r['h'] not in hs): continue
            run=[]
            for p in r['q']+[None]:
                if p is None or inn(*p) or not(x0-200<p[0]<x1+200 and z0-200<p[1]<z1+200):
                    if len(run)>1: d.line(run,fill=col,width=wd,joint='curve')
                    run=[]
                else: run.append(X(p))
    for n,kd,p in OLD: d.line([X(q) for q in p],fill={'main':'#c4281c','lane':'#a89e8c'}.get(kd,'#e0912f'),width={'main':5*f,'lane':1*f}.get(kd,3*f))
    F=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',17)
    for t,x,z in label:
        a,b=X((x,z)); 
        for dx in(-2,-1,0,1,2):
            for dy in(-2,-1,0,1,2): d.text((a+dx,b+dy),t,fill='#fffdf2',font=F,anchor='mm')
        d.text((a,b),t,fill='#1c3a2c',font=F,anchor='mm')
    im.save(fn)
if __name__=='__main__':
    g=lambda t,x,z:(t,*ke([(x,z)])[0])
    lab=[g('Alun-Alun',20,60),g('Perempatan BCA',-420,-330),g('Pasar',760,1220),g('Beji',2650,2150),g('Mojorejo',4700,3480),g('Dadaprejo',5650,4260),g('Songgoriti',-2350,-980),g('Payung',-4000,20),g('ke Pujon',-5600,-2900),g('Jalan bunga',470,-1900),g('Selecta',-100,-5200),g('Pandanrejo',2000,-560),g('Oro-Oro Ombo',900,2500),g('Junrejo',3900,4450),g('Ir. Soekarno',3750,2900),g('Pattimura',1650,1130),g('Diponegoro',900,480),g('Sultan Agung',-60,1010),g('Brantas',430,-700),g('Bukit Berbunga',700,-2900),g('Sudirman',-1050,-560),g('Abdul Gani',-1000,640)]
    peta('baru.png',-5000,-5000,5000,5000,1500,1,lab); peta('pusat.png',-900,-900,1300,1300,1100,2)
