"""Main roads by hand: our name, kind, width, one-way?, places the line passes (real metres), real names, exit of the old town at the start/end."""
from jaringan import *
# (name, kind, w, walk, arah, points, real names, class rank allowed, start in game, extra)
R=[]
def r(id,nama,kind,w,walk,arah,pts,asli,rank=2,mulai=None,**k): R.append(dict(id=id,nama=nama,kind=kind,w=w,walk=walk,arah=arah,pts=pts,asli=asli,rank=rank,mulai=mulai,**k))
PBS=('Jalan Panglima Sudirman','Jalan Panglima Besar Sudirman')
r('sudirman','Jalan Panglima Sudirman','main',11,2.2,'dua',[(-360,-173),(-995,-355),(-1700,-541)],PBS,1,(-380,-72),tengah=[[(-995,-355),(-1700,-541),4]],potong=(-360,-173))
r('trunojoyo','Jalan Trunojoyo','main',10,1.8,'dua',[(-1700,-541),(-1868,-594),(-3012,-497)],('Jalan Trunojoyo',),1)
r('payung','Jalan Raya Payung','main',8.5,.6,'dua',[(-3012,-497),(-4035,-385),(-4122,-605),(-4288,-2011)],('Jalan Raya Payung',),1)
r('pujon','Jalan Raya Pujon','main',9,1,'dua',[(-4288,-2011),(-5300,-2480)],('Jalan Brigadir Jenderal Abdul Manan Wijaya',),1,ujung='barat')
r('brantas','Jalan Brantas','main',10,2.2,'dua',[(-40,-468),(121,-910)],('Jalan Brantas',),1,(-222,-210))
r('kembang','Jalan Bukit Berbunga','main',9.5,1.8,'dua',[(121,-910),(329,-3922)],('Jalan Bukit Berbunga',),1)
r('punten','Jalan Raya Punten','main',8.5,1.4,'dua',[(329,-3922),(420,-4758)],('Jalan Raya Punten',),1)
r('tulungrejo','Jalan Raya Tulungrejo','main',8,1.2,'dua',[(420,-4758),(252,-6659)],('Jalan Raya Tulungrejo',),1)
r('cangar','Jalan Raya Cangar','main',7.5,.8,'dua',[(252,-6659),(-3,-9650),(592,-12839)],('Jalan Raya Bumiaji - Cangar',),1)
r('sumberbrantas','Jalan Raya Sumber Brantas','main',7,.6,'dua',[(592,-12839),(419,-14982)],('Jalan Raya Sumberbrantas',),1,ujung='utara')
r('suropati','Jalan Untung Suropati','main',9,1.8,'dua',[(-430,389),(-524,388),(-630,383),(-1729,212)],('Jalan Untung Suropati',),1,(-380,150))
r('hasanudin','Jalan Hasanudin','main',8.5,1.6,'dua',[(-1700,-541),(-1701,-533),(-1729,212)],('Jalan Hasanuddin',),1)
r('gani-bawah','Jalan Abdul Gani Bawah','main',9,1.8,'dua',[(-524,388),(-564,785),(-555,796)],('Jalan Abdul Gani Bawah',),1)
r('sultan-agung','Jalan Sultan Agung','main',24,2.5,'dua',[(265,1015),(-553,814),(-555,796)],('Jalan Sultan Agung',),1,tengah=[[(265,1015),(-553,814),9]],kembar=True)
# the grass triangle with the thumb: no roundabout, three one-way sides (open map). West side and north side are both part of Jalan Sultan Agung, the south-east side is the start of Imam Bonjol
r('jempol-kulon','Jalan Sultan Agung','main',8,1.2,'satu',[(384,1065),(265,1015)],('Jalan Sultan Agung',),1,bagian=True,tonjol=[(0,0),(.35,2),(.6,4),(.81,4.6),(1,0)])
r('jempol-lor','Jalan Sultan Agung','main',8,1.2,'satu',[(269,999),(352,1021),(442,1047)],('Jalan Sultan Agung',),1,bagian=True,tonjol=[(0,0),(.13,7),(.3,10.5),(.5,13),(.75,10),(1,0)])
r('gani-atas','Jalan Abdul Gani Atas','main',8.5,1.6,'dua',[(-555,796),(-569,826),(-1094,1387)],('Jalan Abdul Gani Atas',),2,arahbebas=True)
r('agus-salim','Jalan Agus Salim','main',9,1.8,'dua',[(214,220),(352,1021)],('Jalan KH. Agus Salim',),2,(84,128),arahbebas=True)
r('agus-salim-ngisor','Jalan Agus Salim Ngisor','main',10,2,'satu',[(416,1312),(384,1065)],('Jalan KH. Agus Salim',),1)
r('diponegoro','Jalan Diponegoro','main',10.5,2,'dua',[(334,208),(423,304),(971,885)],('Jalan Diponegoro',),1,(320,104))
r('imam-bonjol','Jalan Imam Bonjol','main',10,2,'satu',[(384,1065),(442,1047),(971,885)],('Jalan Imam Bonjol Bawah',),1)
r('pattimura-atas','Jalan Pattimura Atas','main',10,2,'satu',[(971,885),(988,900),(1231,1116),(1262,1140)],('Jalan Pattimura',),1)
r('pattimura','Jalan Pattimura','main',11,2,'dua',[(1262,1140),(1479,1322),(1512,1353),(1662,1493),(1978,1800)],('Jalan Pattimura',),1,tengah=[[(1512,1353),(1662,1493),3]])
r('dewi-sartika','Jalan Dewi Sartika','main',11,2.2,'satu',[(1262,1140),(1218,1147),(995,1202),(705,1270),(416,1312)],('Jalan Dewi Sartika',),1,tengah=[[(995,1202),(705,1270),4]])
r('soekarno','Jalan Ir. Soekarno','main',13,2,'dua',[(1978,1800),(3576,3240),(5265,3744),(5889,4185),(6143,4404)],('Jalan Insinyur Soekarno',),1)
r('kota-besar','Jalan Raya Kota Besar','main',14,2,'dua',[(6143,4404),(6900,4980)],('Jalan Raya Mulyoagung',),1,ujung='tenggara')
r('hatta','Jalan Mohammad Hatta','main',11,1.6,'dua',[(5265,3744),(5475,3486),(6116,3410),(7218,2863)],('Jalan Doktorandus Mohammad Hatta','Jalan Drs. Mohammad Hatta'),1,ujung='timur')
r('wukir','Jalan Wukir','street',7,1.2,'dua',[(988,900),(2707,778)],('Jalan Wukir',),2)
r('alternatif','Jalan Alternatif','street',7,1,'dua',[(2707,778),(2722,790),(5155,2964),(5018,3389)],('Jalan Alternatif Batu - Malang',),2)
r('mojowarno','Jalan Mojowarno','street',6.5,1,'dua',[(5018,3389),(4877,3561),(3461,3011)],('Jalan Mojowarno',),2)
r('oro-oro-ombo','Jalan Raya Oro-Oro Ombo','main',9,1.8,'dua',[(416,1312),(497,1644),(608,2001),(1174,3520)],('Jalan Raya Oro-Oro Ombo',),1,tengah=[[(497,1644),(608,2001),14]],arahbebas=True)
r('tlekung','Jalan Raya Tlekung','main',8,1.2,'dua',[(1174,3520),(1373,4095)],('Jalan Raya Tlekung',),1)
r('hasanudin-kidul','Jalan Hasanudin Kidul','main',8,1.4,'dua',[(1373,4095),(3751,4255)],('Jalan Hasanuddin',),1)
r('junrejo','Jalan Raya Junrejo','main',8,1.2,'dua',[(4814,3744),(3744,4281)],('Jalan Diponegoro',),1)
r('junrejo-kidul','Jalan Junrejo Kidul','main',8,1.2,'dua',[(3744,4281),(4084,4774),(4349,4962),(4459,5496)],('Jalan Diponegoro',),1,ujung='selatan')
r('locari','Jalan Areng-Areng','street',6.5,1,'dua',[(3734,4358),(1382,4252),(1373,4095)],('Jalan Raya Junrejo','-'),2)
r('dadaprejo','Jalan Pronoyudo','street',7,1.2,'dua',[(5889,4187),(5530,5089)],('Jalan Pronoyudo',),1,ujung='selatan kampus')
r('lingkar-kulon','Jalan Lingkar Kulon','street',7,1.2,'dua',[(-1094,1387),(-1261,2225)],('-',),2)
r('lingkar-kidul','Jalan Lingkar Kidul','main',10,1.4,'dua',[(675,2105),(16,2276),(-418,2367),(-738,2406),(-1088,2285),(-1261,2225)],('-',),2,arahbebas=True,tengah=[[(675,2105),(-738,2406),3]])
r('punggung','Jalan Srebet','street',7,1,'dua',[(-738,2406),(-741,2412),(-914,2583),(-685,3331),(-640,3403),(-149,4019),(1332,4602)],('-',),2,arahbebas=True)
r('pandanrejo','Jalan Raya Pandanrejo','main',8.5,1.4,'dua',[(121,-910),(2567,-750)],('Jalan Raya Pandanrejo',),1)
r('giripurno','Jalan Raya Giripurno','main',8.5,1.4,'dua',[(2567,-750),(5332,277),(5560,500)],('Jalan Raya Giripurno',),1,ujung='timur-laut')
r('selecta','Jalan Raya Selecta','street',6.5,1,'dua',[(441,-5113),(249,-5330),(241,-5336),(182,-5339)],('Jalan Raya Selecta',),2)
r('kungkuk','Jalan Kungkuk','street',6.5,1,'dua',[(182,-5339),(123,-5372),(-195,-5637),(-210,-5648),(-365,-5054),(-300,-3788)],('-',),2,arahbebas=True)
r('gunungsari','Jalan Gunungsari','street',6.5,1,'dua',[(265,-2991),(-138,-3069),(-380,-3307),(-300,-3788)],('-',),2)
r('wongso','Jalan Wongso','street',6.5,1,'dua',[(-300,-3788),(-1346,-3488)],('Jl. Wongso',),2)
r('sumberejo','Jalan Raya Sumberejo','street',6.5,1,'dua',[(-1346,-3488),(-1595,-1302)],('-',),2)
r('indragiri','Jalan Indragiri','street',7,1.2,'dua',[(-1595,-1302),(-1700,-541)],('Jalan Indragiri',),2)
from samar import nama_jalan
for q in R: nama_jalan(q)
def telusur(r):
    ns=[dekat(*p,rank=max(2,r['rank'])) for p in r['pts']]; N=[ns[0]]; WS=[]
    for a,b in zip(ns,ns[1:]):
        if a==b: continue
        n,w=jalur(a,b,r['asli'],2,not r.get('arahbebas'))
        if n is None: n,w=jalur(a,b,r['asli'],2,False); print('  arah dilanggar',r['id'])
        N+=n[1:]; WS+=w
    r['n']=N; r['ways']=list(dict.fromkeys(WS)); r['panjang']=sum(math.dist(XY[a],XY[b]) for a,b in zip(N,N[1:])); r['lain']=sorted({(W[w]['h'],W[w]['t'].get('name','-')) for w in WS})
    return r
if __name__=='__main__':
    for q in R:
        telusur(q); print(q['id'],round(q['panjang']),len(q['n']),[tuple(map(round,XY[q['n'][0]])),tuple(map(round,XY[q['n'][-1]]))],q['lain'])
