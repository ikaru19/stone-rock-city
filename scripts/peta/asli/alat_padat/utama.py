"""Main roads: centre line of the twin roads, condensed, rounded, all ends exactly on their junction."""
from skala import *
from garis import *
from jaringan import W,ADJ,RANK
STEP=8
RANTAI=[['brantas','kembang','punten','tulungrejo','cangar','sumberbrantas'],['diponegoro','pattimura-atas','pattimura','soekarno','kota-besar'],['sudirman','trunojoyo','payung','pujon'],['dewi-sartika'],['agus-salim-ngisor'],['sultan-agung'],['imam-bonjol'],['jempol-kulon'],['jempol-lor'],['suropati'],['agus-salim'],['gani-bawah','gani-atas','lingkar-kulon'],['oro-oro-ombo','tlekung'],['hatta'],['junrejo','junrejo-kidul'],['hasanudin-kidul'],['locari'],['dadaprejo'],['lingkar-kidul'],['punggung'],['pandanrejo','giripurno'],['wukir','alternatif','mojowarno'],['selecta','kungkuk'],['gunungsari','wongso','sumberejo','indragiri','hasanudin']]
RM={'main':24,'street':16}; KHUSUS={'payung':15,'cangar':14,'sumberbrantas':14,'selecta':12,'kungkuk':12,'lingkar-kidul':16}
# where the old streets come from: last point inside the town, so that the new road leaves in the same direction
LAMA={'sudirman':[(-300,-58),(-380,-72)],'suropati':[(-300,138),(-380,150)],'brantas':[(-226.2,-166),(-222,-210)],'diponegoro':[(170,122),(320,104)],'agus-salim':[(86,90),(84,128)]}
BY={q['id']:q for q in R}
def utama(L,log=print):
    # --- twin roads become one line in the middle
    ALIAS={}  # real node -> (route, index)
    for q in R:
        for i,n in enumerate(q['n']): ALIAS.setdefault(n,(q['id'],i))
    inr=set(ALIAS); used={w for q in R for w in q['ways']}; sis=[]
    for w in W.values():
        if RANK[w['h']]<=3 and w['h']!='unclassified' and w['id'] not in used:
            best=[]
            for n in w['n']:
                if n in ALIAS: best.append((0,ALIAS[n])); continue
                p=XY[n]; b=(46,None)
                for q in R:
                    if not q.get('_box'): xs=[XY[k][0] for k in q['n']]; zs=[XY[k][1] for k in q['n']]; q['_box']=(min(xs)-50,min(zs)-50,max(xs)+50,max(zs)+50)
                    B=q['_box']
                    if not(B[0]<p[0]<B[2] and B[1]<p[1]<B[3]): continue
                    for i,k in enumerate(q['n']):
                        d=math.dist(p,XY[k])
                        if d<b[0]: b=(d,(q['id'],i))
                best.append(b)
            if all(b[1] for b in best):
                for n,b in zip(w['n'],best): ALIAS.setdefault(n,b[1])
                sis.append(w)
            elif w['p'][0][1]>-16000: pass
    twin={}
    for w in sis:
        if w['t'].get('oneway')=='yes' and len(w['n'])>2:
            for n in w['n']: twin.setdefault(ALIAS[n][0],[]).append(w)
    C={}
    for q in R:
        P=[XY[n] for n in q['n']]; T={w['id']:w for w in twin.get(q['id'],[])}.values(); M=[]
        for p in P:
            b=(44,None)
            for w in T:
                if w['h'].endswith('_link'): continue
                d,s,_=dekat_garis(w['p'],p)
                if d<b[0]: b=(d,di(w['p'],pan(w['p']),s))
            M.append(((p[0]+b[1][0])/2,(p[1]+b[1][1])/2) if b[1] else p)
        # jumps where the twin begins are eased
        o=[(m[0]-p[0],m[1]-p[1]) for m,p in zip(M,P)]
        for _ in range(3): o=[o[0]]+[((a[0]+2*b[0]+c[0])/4,(a[1]+2*b[1]+c[1])/4) for a,b,c in zip(o,o[1:],o[2:])]+[o[-1]]
        C[q['id']]=[(p[0]+d[0],p[1]+d[1]) for p,d in zip(P,o)]
    # --- junction groups: ends and shared nodes
    J=[]; at={}
    def grup(a,b):
        ga,gb=at.get(a),at.get(b)
        if ga is None and gb is None: J.append({a,b}); at[a]=at[b]=J[-1]
        elif ga is None: gb.add(a); at[a]=gb
        elif gb is None: ga.add(b); at[b]=ga
        elif ga is not gb: 
            ga|=gb
            for k in gb: at[k]=ga
            J.remove(gb)
    where={}
    for q in R:
        for i,n in enumerate(q['n']): where.setdefault(n,[]).append((q['id'],i))
    lepas=[]
    for q in R:
        for e in (0,len(q['n'])-1):
            n=q['n'][e]; k=[a for a in where[n] if a[0]!=q['id']]
            if not k:
                b=(48,None)
                for o in R:
                    if o is q: continue
                    for i,m in enumerate(o['n']):
                        d=math.dist(XY[n],XY[m])
                        if d<b[0]: b=(d,(o['id'],i))
                if b[1]: k=[b[1]]
            if k:
                for a in k: grup((q['id'],e),a)
            else: lepas.append((q['id'],e))
    for n,a in where.items():
        if len(a)>1:
            for b in a[1:]:
                if n in (BY[a[0][0]]['n'][0],BY[a[0][0]]['n'][-1],BY[b[0]]['n'][0],BY[b[0]]['n'][-1]): grup(a[0],b)
    log('ujung lepas',lepas)
    # --- chains, one after the other; the first one through a junction fixes its place
    pos={}; OUT={}; S0={}
    for ch in RANTAI:
        real=[]; idx=[]; ghost=0
        for id in ch:
            for i,p in enumerate(C[id]):
                if i==0 and real: idx[-1].append((id,0)); continue
                real.append(p); idx.append([(id,i)])
        g=[L(*p) for p in real]
        if ch[0] in LAMA: g[0]=LAMA[ch[0]][-1]
        if BY[ch[0]].get('tonjol'): # a short side drawn by hand: (part of the way, metres to the left of the straight line)
            T_=BY[ch[0]]['tonjol']; a,b=g[0],g[-1]; l=math.dist(a,b); u=((b[0]-a[0])/l,(b[1]-a[1])/l)
            def geser(t):
                (p0,h0),(p1,h1)=next((e,f) for e,f in zip(T_,T_[1:]) if t<=f[0]); v=(t-p0)/(p1-p0); return h0+(h1-h0)*(math.sin(v*math.pi/2) if p0==0 else 1-math.cos(v*math.pi/2) if p1==1 else v)
            baru=[]; bi=[]
            for i,q in enumerate(real):
                if i:
                    o=real[i-1]; k=int(math.dist(o,q)/12)
                    for v in range(1,k+1): baru.append((o[0]+(q[0]-o[0])*v/(k+1),o[1]+(q[1]-o[1])*v/(k+1))); bi.append([])
                baru.append(q); bi.append(idx[i])
            real,idx=baru,bi; S_=pan(real); m=[v/S_[-1] for v in S_]
            g=[(a[0]+u[0]*l*t+u[1]*geser(t),a[1]+u[1]*l*t-u[0]*geser(t)) for t in m]
        s=pan(g); n=max(2,round(s[-1]/STEP)); ds=s[-1]/n; p=[di(g,s,ds*i) for i in range(n+1)]; rs=[]
        # real point of every sample
        k=0
        for i in range(n+1):
            while k<len(s)-2 and s[k+1]<ds*i: k+=1
            u=max(0,min(1,(ds*i-s[k])/((s[k+1]-s[k]) or 1))); rs.append((real[k][0]+(real[k+1][0]-real[k][0])*u,real[k][1]+(real[k+1][1]-real[k][1])*u))
        pin={0:p[0]}; own=[]; near={}
        for v,I in enumerate(idx):
            for a in I:
                near[a]=min(n,max(0,round(s[v]/ds)))
                if a in at:
                    G=id_=at[a]; key=min(G)
                    if key in pos: pin[near[a]]=pos[key]
                    else: own.append((key,near[a]))
        if ch[0] in LAMA:
            a,b=LAMA[ch[0]][-2:]; l=math.dist(a,b); u=((b[0]-a[0])/l,(b[1]-a[1])/l); pin[0]=b; pin[1]=(b[0]+u[0]*ds,b[1]+u[1]*ds); pin[2]=(b[0]+u[0]*2*ds,b[1]+u[1]*2*ds)
        Rm=min(KHUSUS.get(id,RM[BY[id]['kind']]) for id in ch) if len(ch)>1 and False else None
        # radius differs along the chain: run once per road with its own radius, the joins stay free
        q=p
        rad=[0]*(n+1)
        for id in ch:
            a,b=near[(id,0)],near[(id,len(C[id])-1)]
            for i in range(min(a,b),max(a,b)+1): rad[i]=KHUSUS.get(id,RM[BY[id]['kind']])
        q=halus2(p,pin,rad,ds)
        for key,i in own: pos.setdefault(key,q[i])
        for a,i in near.items(): S0[a]=(ch[0],i)
        OUT[ch[0]]=(ch,q,rs,near,ds)
    return dict(C=C,ALIAS=ALIAS,J=J,at=at,pos=pos,OUT=OUT,S0=S0)
def halus2(p,pin,rad,ds):
    # one pass with the widest radius per stretch: halus() takes one number, so scale the points' index
    R=sorted(set(rad)); q=halus(p,pin,min(R),ds,awal=3)
    for r in R[1:]:
        # only the stretches that want at least r
        i=0
        while i<len(q):
            if rad[i]>=r:
                j=i
                while j+1<len(q) and rad[j+1]>=r: j+=1
                if j-i>3:
                    sub={k-i:q[k] if k not in pin else pin[k] for k in range(i,j+1) if k in pin or k in(i,j)}
                    if j-i>6 and i>0: sub[0]=q[i]
                    q[i:j+1]=halus(q[i:j+1],sub,r,ds,awal=0,maks=34)
                i=j+1
            else: i+=1
    return q
if __name__=='__main__':
    s,w=medan(); L=buat(ukuran_dari(s,w),TARIK); U=utama(L); print(len(U['J']),'simpang jalan besar')
    from PIL import Image,ImageDraw
    k=.19; im=Image.new('RGB',(1900,1900),'white'); d=ImageDraw.Draw(im); X=lambda p:((p[0]+5000)*k,(p[1]+5000)*k)
    for ch,q,rs,near,ds in U['OUT'].values():
        for id in ch:
            a,b=near[(id,0)],near[(id,len(U['C'][id])-1)]; d.line([X(p) for p in q[a:b+1]],fill='#c22' if BY[id]['kind']=='main' else '#282',width=3)
    for p in P: x,z=X(L(p['x'],p['z'])); d.ellipse([x-2,z-2,x+2,z+2],fill='#22c')
    im.save('utama.png')
