"""Real metres -> game metres, condensed. A net of point pairs every 150 m: near a landmark the ground keeps almost its size, filler gets short, the old centre stays where it is. No folds."""
import json,math,os,sys
S=.72
# the old centre: real point -> point in src/layout.ts
PUSAT=[((-188,-124),(-236,-52)),((212,-117),(72,-45)),((-69,-378),(-226.2,-166)),((243,-395),(85.8,-168)),((-313,257),(-240,128)),((214,220),(84,128)),((334,208),(322,104)),((-55,-440),(-222,-212)),((-360,-173),(-382,-72)),((-430,335),(-382,150)),((195,28),(76,5)),((-20,250),(-68,128)),((340,-28),(322,-30))]
def U(r2): return r2*math.log(r2) if r2>0 else 0.
def solve(M,Y):
    M=[r[:]+y[:] for r,y in zip(M,Y)]; N=len(M)
    for i in range(N):
        k=max(range(i,N),key=lambda j:abs(M[j][i])); M[i],M[k]=M[k],M[i]; v=M[i][i]; M[i]=[q/v for q in M[i]]
        for j in range(N):
            if j!=i and M[j][i]:
                f=M[j][i]; Ri=M[i]; M[j]=[x-f*y for x,y in zip(M[j],Ri)]
    return [r[N:] for r in M]
class Tps:
    def __init__(s,A):
        n=len(A); s.P=[(p[0]/1000,p[1]/1000) for p,_ in A]; D=lambda a,b:(a[0]-b[0])**2+(a[1]-b[1])**2
        M=[[U(D(a,b)) for b in s.P]+[1.,a[0],a[1]] for a in s.P]+[[1.]*n+[0,0,0],[p[0] for p in s.P]+[0,0,0],[p[1] for p in s.P]+[0,0,0]]
        s.X=solve(M,[[float(q[0]),float(q[1])] for _,q in A]+[[0.,0.]]*3); s.n=n
    def __call__(s,x,z):
        x/=1000; z/=1000; X=s.X; n=s.n; u=X[n][0]+X[n+1][0]*x+X[n+2][0]*z; v=X[n][1]+X[n+1][1]*x+X[n+2][1]*z
        for (a,b),(c,d) in zip(s.P,X):
            r=(x-a)*(x-a)+(z-b)*(z-b)
            if r>0: t=r*math.log(r); u+=c*t; v+=d*t
        return u,v
kota=Tps(PUSAT+[((math.cos(k*math.pi/8)*R,math.sin(k*math.pi/8)*R),(math.cos(k*math.pi/8)*R*S-(18 if R<2000 else 0),math.sin(k*math.pi/8)*R*S)) for R in (1500,2600,5000) for k in range(16)])
G=150; X0,Z0,X1,Z1=-7500,-16500,8700,7800; NX=(X1-X0)//G+1; NZ=(Z1-Z0)//G+1
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0.,min(1.,(x-a)/(b-a))))
class Lipat:
    def __init__(s,X,Z): s.X=X; s.Z=Z
    def jala(s,x,z):
        u=max(0,min(NX-1.0001,(x-X0)/G)); v=max(0,min(NZ-1.0001,(z-Z0)/G)); i=int(u); j=int(v); a=u-i; b=v-j; k=j*NX+i
        f=lambda A:(A[k]*(1-a)+A[k+1]*a)*(1-b)+(A[k+NX]*(1-a)+A[k+NX+1]*a)*b
        return f(s.X),f(s.Z)
    def __call__(s,x,z):
        r=max(math.hypot(x+30,z+60),1); t=sm(480,900,r)
        if t<=0: return kota(x,z)
        p=s.jala(x,z)
        if t>=1: return p
        q=kota(x,z); return p[0]*t+q[0]*(1-t),p[1]*t+q[1]*(1-t)
def buat(ukuran,tarik=(),log=print):
    """ukuran(x,z) -> (scale east-west, scale north-south, weight); tarik = [((x,z),(X,Z),weight)] pulls towards a wanted place."""
    n=NX*NZ; at=lambda i,j:(X0+i*G,Z0+j*G)
    wh=[0.]*n; wv=[0.]*n; sh=[0.]*n; sv=[0.]*n
    hx=[0.]*n; vz=[0.]*n
    for j in range(NZ):
        for i in range(NX):
            k=j*NX+i; x,z=at(i,j)
            if i<NX-1: a,b,w=ukuran(x+G/2,z); wh[k]=w; hx[k]=a*G
            if j<NZ-1: a,b,w=ukuran(x,z+G/2); wv[k]=w; vz[k]=b*G
    fix=[0]*n; x=[0.]*n; zz=[0.]*n
    for j in range(NZ):
        for i in range(NX):
            k=j*NX+i; p=at(i,j); r=math.hypot(p[0]+30,p[1]+60)
            x[k]=p[0]*S; zz[k]=p[1]*S*(1 if p[1]>-1500 else .6)
            if r<760: fix[k]=1; x[k],zz[k]=kota(*p)
    ex=[0.]*n; tx=[0.]*n; tz=[0.]*n
    for (a,b),(c,d),w in tarik:
        u=(a-X0)/G; v=(b-Z0)/G; k=int(round(v))*NX+int(round(u)); q=at(int(round(u)),int(round(v))); ex[k]+=w; tx[k]+=w*(c+(q[0]-a)*.6); tz[k]+=w*(d+(q[1]-b)*.6)
    pangkat=[1.]*n; kali=0; wh0,wv0=wh,wv
    while True:
        wh=[a*b for a,b in zip(wh0,pangkat)]; wv=[a*b for a,b in zip(wv0,pangkat)]
        res=[]
        for init,gh,gv,tt in ((x,hx,[0.]*n,tx),(zz,[0.]*n,vz,tz)):
            # minimise sum w (d - g)^2
            def A(p):
                fh=[w*(b-a) for w,a,b in zip(wh,p,p[1:]+[0.])]; fv=[w*(b-a) for w,a,b in zip(wv,p,p[NX:]+[0.]*NX)]
                return [0. if f else a-b+c-d+e*q for a,b,c,d,e,q,f in zip([0.]+fh[:-1],fh,[0.]*NX+fv[:-NX],fv,ex,p,fix)]
            fh=[w*g for w,g in zip(wh,gh)]; fv=[w*g for w,g in zip(wv,gv)]
            rhs=[a-b+c-d+t for a,b,c,d,t in zip([0.]+fh[:-1],fh,[0.]*NX+fv[:-NX],fv,tt)]
            dg=[a+b+c+d+e for a,b,c,d,e in zip([0.]+wh[:-1],wh,[0.]*NX+wv[:-NX],wv,ex)]
            p=init[:]; Ap=A(p); r=[0. if f else b-a for a,b,f in zip(Ap,rhs,fix)]; y=[a/d for a,d in zip(r,dg)]; d=y[:]; rz=sum(a*b for a,b in zip(r,y)); r0=rz
            for it in range(900):
                Ad=A(d); al=rz/sum(a*b for a,b in zip(d,Ad)); p=[a+al*b for a,b in zip(p,d)]; r=[a-al*b for a,b in zip(r,Ad)]; y=[a/e for a,e in zip(r,dg)]; nz=sum(a*b for a,b in zip(r,y))
                if nz<1e-9*r0: break
                be=nz/rz; rz=nz; d=[a+be*b for a,b in zip(y,d)]
            log('  langkah',it); res.append(p)
        # a cell that folds gets stiffer, together with its neighbours, until none does
        X,Z=res; lipat=[k for k in range(n-NX-1) if k%NX<NX-1 and -5300<X0+k%NX*G<7300 and -15000<Z0+k//NX*G<5700 and any(((X[b]-X[a])*(Z[c]-Z[a])-(Z[b]-Z[a])*(X[c]-X[a]))/G/G<.007 for a,b,c in ((k,k+1,k+NX),(k+NX+1,k+NX,k+1)))]
        kali+=1
        if not lipat or kali>14: log('  putaran',kali,'masih terlipat',len(lipat)); return Lipat(X,Z)
        for k in lipat:
            for a in (-1,0,1,2):
                for b in (-1,0,1,2):
                    q=k+a+b*NX
                    if 0<=q<n: pangkat[q]=min(400,pangkat[q]*1.6)

def periksa(L,box=None):
    lo=(9,0,0); hi=(0,0,0); bad=0; X,Z=L.X,L.Z
    for j in range(NZ-1):
        for i in range(NX-1):
            k=j*NX+i
            if math.hypot(X0+i*G+75,Z0+j*G+75)<1100 or not(-5300<X0+i*G<7300 and -15000<Z0+j*G<5700): continue
            for a,b,c in ((k,k+1,k+NX),(k+NX+1,k+NX,k+1)):
                J=((X[b]-X[a])*(Z[c]-Z[a])-(Z[b]-Z[a])*(X[c]-X[a]))/G/G; lo=min(lo,(J,X0+i*G,Z0+j*G)); hi=max(hi,(J,X0+i*G,Z0+j*G)); bad+=J<=.004
    for z in range(-1200,1201,25):
        for x in range(-1200,1201,25):
            if math.hypot(x,z)<1200:
                a=L(x,z); b=L(x+1,z); c=L(x,z+1); J=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); lo=min(lo,(J,x,z)); hi=max(hi,(J,x,z)); bad+=J<=.02
    return lo,hi,bad
