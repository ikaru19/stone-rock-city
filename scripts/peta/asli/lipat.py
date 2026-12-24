import math
S=.78
A=[((-188,-124),(-236,-52)),((212,-117),(72,-45)),((-69,-378),(-226.2,-166)),((243,-395),(85.8,-168)),((-313,257),(-240,128)),((214,220),(84,128)),((334,208),(322,104)),((-55,-440),(-222,-212)),((-360,-173),(-382,-72)),((-430,335),(-382,150)),((236,330),(88,170)),((195,28),(76,5)),((285,-440),(120,-215)),((-20,250),(-68,128))]
for R in (2300,3600,6400,9000):
    for k in range(16):
        a=k*math.pi/8; p=(math.cos(a)*R,math.sin(a)*R); A.append((p,(p[0]*S,p[1]*S)))
n=len(A)
def U(r2): return r2*math.log(r2) if r2>0 else 0.
def solve(M,Y):
    M=[r[:]+y[:] for r,y in zip(M,Y)]; N=len(M)
    for i in range(N):
        k=max(range(i,N),key=lambda j:abs(M[j][i])); M[i],M[k]=M[k],M[i]; v=M[i][i]; M[i]=[q/v for q in M[i]]
        for j in range(N):
            if j!=i and M[j][i]:
                f=M[j][i]; Ri=M[i]; M[j]=[x-f*y for x,y in zip(M[j],Ri)]
    return [r[N:] for r in M]
sc=1/1000 # kilometres, so that the numbers stay well behaved
PS=[(p[0]*sc,p[1]*sc) for p,_ in A]; D=lambda a,b:(a[0]-b[0])**2+(a[1]-b[1])**2
M=[[U(D(a,b)) for b in PS]+[1.,a[0],a[1]] for a in PS]+[[1.]*n+[0,0,0],[p[0] for p in PS]+[0,0,0],[p[1] for p in PS]+[0,0,0]]
X=solve(M,[[float(q[0]),float(q[1])] for _,q in A]+[[0.,0.]]*3)
def satu(x,z):
    x*=sc; z*=sc; u=X[n][0]+X[n+1][0]*x+X[n+2][0]*z; v=X[n][1]+X[n+1][1]*x+X[n+2][1]*z
    for (a,b),(c,d) in zip(PS,X):
        r=(x-a)*(x-a)+(z-b)*(z-b)
        if r>0: t=r*math.log(r); u+=c*t; v+=d*t
    return (u,v)
def ke(pts): return [satu(x,z) for x,z in pts]
if __name__=='__main__':
    lo=(9,0,0); hi=0; bad=0; off=0
    for z in range(-6400,6401,160):
        for x in range(-6400,6401,160):
            a=satu(x,z); b=satu(x+1,z); c=satu(x,z+1); J=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); lo=min(lo,(J,x,z)); hi=max(hi,J); bad+=J<=.02
            if math.hypot(x,z)>2500: off=max(off,math.hypot(a[0]-x*S,a[1]-z*S))
    for z in range(-900,900,30):
        for x in range(-900,900,30):
            a=satu(x,z); b=satu(x+1,z); c=satu(x,z+1); J=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); lo=min(lo,(J,x,z)); hi=max(hi,J); bad+=J<=.02
    print('luas terkecil',tuple(round(v,3) for v in lo),'terbesar',round(hi,2),'terlipat',bad,'| beda dari skala 0,78 di luar 2,5 km:',round(off),'m')
