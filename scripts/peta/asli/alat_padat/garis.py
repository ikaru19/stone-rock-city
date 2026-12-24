"""Lines: even points, round bends, clean junctions. Everything in game metres."""
import math
H=math.hypot; D=math.dist
def pan(p): 
    s=[0.]
    for a,b in zip(p,p[1:]): s.append(s[-1]+D(a,b))
    return s
def di(p,s,t):
    """point at t metres"""
    if t<=0: return p[0]
    if t>=s[-1]: return p[-1]
    lo,hi=0,len(s)-1
    while hi-lo>1:
        m=(lo+hi)//2
        if s[m]<=t: lo=m
        else: hi=m
    u=(t-s[lo])/((s[hi]-s[lo]) or 1); return (p[lo][0]+(p[hi][0]-p[lo][0])*u,p[lo][1]+(p[hi][1]-p[lo][1])*u)
def rata(p,step):
    s=pan(p); n=max(2,int(round(s[-1]/step))); return [di(p,s,s[-1]*i/n) for i in range(n+1)]
def halus(p,pin,Rmin,step,awal=4,maks=30,putar=1500):
    """p = points every `step` metres, pin = {index: point} that must hold. Light smoothing first, then only bends tighter than Rmin are opened."""
    n=len(p); p=[tuple(q) for q in p]
    if n<3: return [pin.get(i,q) for i,q in enumerate(p)]
    # move the line so that the pinned points are right, fading out along 90 m
    if pin:
        ks=sorted(pin); dl={k:(pin[k][0]-p[k][0],pin[k][1]-p[k][1]) for k in ks}; q=[]
        for i in range(n):
            lo=max((k for k in ks if k<=i),default=None); hi=min((k for k in ks if k>=i),default=None); dx=dz=0.
            if lo is not None and lo==hi: dx,dz=dl[lo]
            else:
                R=90/step
                a=max(0,1-(i-lo)/R) if lo is not None else 0; b=max(0,1-(hi-i)/R) if hi is not None else 0
                a=a*a*(3-2*a); b=b*b*(3-2*b)
                if lo is not None and hi is not None and hi-lo<R: u=(i-lo)/(hi-lo); a,b=1-u,u
                if lo is not None: dx+=dl[lo][0]*a; dz+=dl[lo][1]*a
                if hi is not None: dx+=dl[hi][0]*b; dz+=dl[hi][1]*b
            q.append((p[i][0]+dx,p[i][1]+dz))
        p=q
    P=[list(q) for q in p]; O=[tuple(q) for q in p]; fix=[False]*n; fix[0]=fix[-1]=True
    for k in pin: fix[k]=True
    for _ in range(awal):
        q=[r[:] for r in P]
        for i in range(1,n-1):
            if not fix[i]: P[i][0]=q[i][0]+.5*((q[i-1][0]+q[i+1][0])/2-q[i][0]); P[i][1]=q[i][1]+.5*((q[i-1][1]+q[i+1][1])/2-q[i][1])
    for it in range(putar):
        bad=[]
        for i in range(1,n-1):
            a,b,c=P[i-1],P[i],P[i+1]; L=(D(a,b)+D(b,c))/2 or 1e-6; t=abs(math.atan2((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])))
            if t*Rmin>L*1.02: bad.append(i)
        if not bad: break
        w={}
        for i in bad:
            for k,v in ((0,.5),(-1,.35),(1,.35),(-2,.2),(2,.2)): 
                if 0<i+k<n-1: w[i+k]=max(w.get(i+k,0),v)
        q=[r[:] for r in P]
        for i,v in w.items():
            if fix[i]: continue
            for c in (0,1): P[i][c]=q[i][c]+v*((q[i-1][c]+q[i+1][c])/2-q[i][c])
            d=D(P[i],O[i])
            if d>maks: 
                for c in (0,1): P[i][c]=O[i][c]+(P[i][c]-O[i][c])*maks/d
    return [tuple(r) for r in P]
def sederhana(p,tol,wajib=()):
    """Douglas-Peucker, keeps the indexes in wajib; returns indexes"""
    keep=sorted({0,len(p)-1,*wajib}); out=set(keep)
    for a,b in zip(keep,keep[1:]):
        st=[(a,b)]
        while st:
            i,j=st.pop()
            if j-i<2: continue
            A,B=p[i],p[j]; dx,dz=B[0]-A[0],B[1]-A[1]; L2=dx*dx+dz*dz or 1e-9; best=(0,None)
            for k in range(i+1,j):
                t=max(0,min(1,((p[k][0]-A[0])*dx+(p[k][1]-A[1])*dz)/L2)); d=H(p[k][0]-A[0]-dx*t,p[k][1]-A[1]-dz*t)
                if d>best[0]: best=(d,k)
            if best[0]>tol: out.add(best[1]); st+=[(i,best[1]),(best[1],j)]
    return sorted(out)
def dekat_garis(p,q):
    """distance of q to line p, metres along, signed side (+ = right of the direction of the line, x east z south)"""
    b=(1e18,0,0); s=0
    for A,B in zip(p,p[1:]):
        dx,dz=B[0]-A[0],B[1]-A[1]; L=H(dx,dz) or 1e-9; t=max(0,min(1,((q[0]-A[0])*dx+(q[1]-A[1])*dz)/L/L)); d=H(q[0]-A[0]-dx*t,q[1]-A[1]-dz*t)
        if d<b[0]: b=(d,s+L*t,(dx*(q[1]-A[1])-dz*(q[0]-A[0]))/L)
        s+=L
    return b
class Peta2:
    """samples of lines in 40 m cells, to ask what is near"""
    C=40
    def __init__(s): s.g={}
    def tambah(s,p,tag,step=8):
        for q in rata(p,step) if len(p)>1 else p: s.g.setdefault((int(q[0]//s.C),int(q[1]//s.C)),[]).append((q[0],q[1],tag))
    def buang(s,tag):
        for k in s.g: s.g[k]=[e for e in s.g[k] if e[2]!=tag]
    def dekat(s,q,r,kecuali=()):
        i0,i1=int((q[0]-r)//s.C),int((q[0]+r)//s.C); j0,j1=int((q[1]-r)//s.C),int((q[1]+r)//s.C); b=(r,None)
        for i in range(i0,i1+1):
            for j in range(j0,j1+1):
                for e in s.g.get((i,j),()):
                    if e[2] in kecuali: continue
                    d=H(e[0]-q[0],e[1]-q[1])
                    if d<b[0]: b=(d,e)
        return b
