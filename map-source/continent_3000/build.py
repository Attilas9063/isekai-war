# 由 source.map 產生 world.json：python3 extract.py && python3 build.py（需要 numpy、scipy、shapely）
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))
import json,glob,math,heapq,random,hashlib,sys
import numpy as np
from collections import defaultdict,Counter
from shapely import Polygon,LineString,Point,MultiLineString,unary_union,polygonize,STRtree,box,prepare,contains_xy,set_precision
from scipy.spatial import Voronoi,cKDTree
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter,map_coordinates
L=open('source.map',encoding='utf8',newline='').read().split('\r\n')
geo=json.load(open('geo.json'));FE={f['i']:f for f in json.loads(L[12]) if f};rng=np.random.default_rng(7)
N,B=3000,210;S=9.72;X0,Y0,X1,Y1=48,2,1408,690;W,H=round((X1-X0)*S),round((Y1-Y0)*S)
T=lambda p:[((x-X0)*S,(y-Y0)*S) for x,y in p]
pg=lambda i:Polygon(T(geo['F'][str(i)])).buffer(0)
lakes=[i for i,f in FE.items() if f['type']=='lake' and f['cells']>=3]
land=unary_union([pg(i) for i in(2,3,7)]);lk=unary_union([pg(i).buffer(8) for i in lakes]);land=land.difference(lk).simplify(9)
land=unary_union([p for p in land.geoms if p.area>6000]) if land.geom_type!='Polygon' else land
print('W,H',W,H,'land',land.area/1e6,'cell',land.area/(N+B),'parts',[round(p.area/1e6,2) for p in land.geoms],'lakes',len(lakes))
# 高度
g=json.loads(L[6]);hp=np.array(g['points']);hv=np.array(list(map(int,L[7].split(','))),float)
gx,gy=np.meshgrid(np.arange(0,1517,2),np.arange(0,709,2));hm=griddata(hp,hv,(gx,gy),'linear',fill_value=0);bl=gaussian_filter(hm,22)
samp=lambda m,P:map_coordinates(m,[(P[:,1]/S+Y0)/2,(P[:,0]/S+X0)/2],order=1)
# 種子：在陸地內反覆取重心，讓每格大小相近
st=14;xs,ys=np.meshgrid(np.arange(st/2,W,st),np.arange(st/2,H,st));prepare(land);ok=contains_xy(land,xs.ravel(),ys.ravel());PX=np.c_[xs.ravel()[ok],ys.ravel()[ok]];M=N+B
sd=PX[rng.choice(len(PX),M,replace=False)]
for it in range(40):
    lab=cKDTree(sd).query(PX)[1];c=np.bincount(lab,minlength=M);k=c>0;n=sd.copy();n[k,0]=np.bincount(lab,PX[:,0],M)[k]/c[k];n[k,1]=np.bincount(lab,PX[:,1],M)[k]/c[k];n[~k]=PX[rng.choice(len(PX),(~k).sum())]
    sd=sd+(n-sd)*(1 if it<5 else .9)
    if it==12: sd+=rng.normal(0,24,sd.shape)
    if it>=16: break
far=np.array([[-W,-H],[2*W,-H],[-W,2*H],[2*W,2*H],[W/2,-2*H],[W/2,3*H]])
V=Voronoi(np.r_[sd,far]);lines=[]
def jit(a,b,amp,lim=26):
    p=[a,b];r=random.Random(hashlib.md5(repr((a,b)).encode()).hexdigest());A=math.dist(a,b)*amp
    while math.dist(p[0],p[1])>lim:
        o=[p[0]]
        for q in range(1,len(p)):
            (x,y),(u,v)=p[q-1],p[q];l=math.dist(p[q-1],p[q]) or 1;d=(r.random()-.5)*2*A;o+=[((x+u)/2-(v-y)/l*d,(y+v)/2+(u-x)/l*d),p[q]]
        p=o;A*=.5
    return p
for (a,b) in V.ridge_vertices:
    if a<0 or b<0: continue
    a,b=sorted([tuple(map(float,V.vertices[a])),tuple(map(float,V.vertices[b]))])
    if max(map(abs,a+b))>4*W: continue
    if not(-400<min(a[0],b[0]) and max(a[0],b[0])<W+400 and -400<min(a[1],b[1]) and max(a[1],b[1])<H+400): lines.append(LineString([a,b]));continue
    lines.append(LineString(jit(a,b,.14)))
def coast(r):
    o=[]
    for a,b in zip(r.coords[:-1],r.coords[1:]): o+=jit(a,b,.1,40)[:-1]
    return LineString(o+[o[0]])
rings=[coast(r) for p in land.geoms for r in [p.exterior,*p.interiors]]
CL=unary_union([Polygon(coast(p.exterior),[coast(i) for i in p.interiors]).buffer(0) for p in land.geoms]);prepare(CL)
net=set_precision(unary_union(lines+rings),1);faces=[f for f in polygonize(list(net.geoms)).geoms if CL.contains(f.representative_point())]
tr=cKDTree(sd);own=[]
# 每個小面歸屬：取面內多點中最近種子的多數
for f in faces:
    x0,y0,x1,y1=f.bounds;q=rng.uniform([x0,y0],[x1,y1],(40,2));q=q[contains_xy(f,q[:,0],q[:,1])];rp=f.representative_point();q=np.r_[q,[[rp.x,rp.y]]];own.append(Counter(tr.query(q)[1].tolist()).most_common(1)[0][0])
G=defaultdict(list)
for f,o in zip(faces,own):G[o].append(f)
cell={};rest=[]
for o,fs in G.items():
    fs.sort(key=lambda f:-f.area);cell[o]=fs[0];rest+=fs[1:]
ids=list(cell);tree=STRtree([cell[i] for i in ids]);add=defaultdict(list);solo=0
for f in rest:
    bs=max(((f.intersection(cell[ids[j]]).length,ids[j]) for j in tree.query(f)),default=(0,-1))
    if bs[0]>5:add[bs[1]].append(f)
    elif f.area>5000:cell[M+solo]=f;solo+=1
for o,fs in add.items():
    u=unary_union([cell[o],*fs])
    if u.geom_type=='Polygon':cell[o]=Polygon(u.exterior)
P=[p for p in cell.values()]
# 過小的格子併入鄰格
def segs(p):
    c=[(round(x),round(y)) for x,y in p.exterior.coords];return [(a,b) if a<b else (b,a) for a,b in zip(c[:-1],c[1:]) if a!=b]
P=[set_precision(p,1) for p in P];P=[max(p.geoms,key=lambda q:q.area) if p.geom_type!='Polygon' else p for p in P]
def adjacency(P):
    m=defaultdict(list)
    for i,p in enumerate(P):
        for s in segs(p):m[s].append(i)
    A=defaultdict(lambda:defaultdict(float))
    for s,c in m.items():
        if len(c)==2 and c[0]!=c[1]:A[c[0]][c[1]]+=math.dist(*s);A[c[1]][c[0]]+=math.dist(*s)
    return m,A
m,A=adjacency(P);dead=set()
for i in sorted(range(len(P)),key=lambda i:P[i].area):
    if P[i].area<4200 and A[i]:
        j=max((q for q in A[i] if q not in dead),key=lambda q:A[i][q],default=None)
        if j is None:continue
        u=unary_union([P[i],P[j]])
        if u.geom_type=='Polygon':P[j]=Polygon(u.exterior);dead.add(i);m,A2=None,None
P=[p for i,p in enumerate(P) if i not in dead];m,A=adjacency(P);n=len(P);print('格',n,'面積',[round(float(x)) for x in np.percentile([p.area for p in P],[0,5,50,95,100])],'solo',solo)
def anchor(p):
    c=p.centroid
    return (c.x,c.y) if p.buffer(-18).contains(c) else (lambda r:(r.x,r.y))(p.buffer(-max(5,p.area**.5*.2)).representative_point() if not p.buffer(-max(5,p.area**.5*.2)).is_empty else p.representative_point())
C=np.array([anchor(p) for p in P]);h=samp(hm,C);pr=h-samp(bl,C)
# 屏障：高而且突出於周圍的山脊；使用者標的關隘保持可通行
score=h*.55+pr*1.5;gate=T([(916.3,509.8),(908.8,510.3),(894.7,515.9),(887,520.6)]);gl=LineString(gate);road={i for i in range(n) if P[i].distance(gl)<1}
coastc={c[0] for s,c in m.items() if len(c)==1};near=np.array([gl.distance(Point(*c)) for c in C]);score=score+np.where((near<520)&(h>50),22,0);score[[*road]]=-99
for i in coastc:score[i]-=18
def comps(ex):
    S=set(range(n))-ex;o=[]
    while S:
        s=[S.pop()];
        for c in s:
            for q in A[c]:
                if q in S:S.remove(q);s.append(q)
        o.append(s)
    return sorted(o,key=len,reverse=True)
base=len(comps(set()));print('島塊',[len(c) for c in comps(set())]);need=n-N
def smooth(s):return np.array([s[i]*.6+.4*np.mean([s[q] for q in A[i]] or [s[i]]) for i in range(n)])
sc=smooth(score);sc[[*road]]=-99;wall=set()
for i in np.argsort(-sc):
    if len(wall)>=need:break
    wall.add(int(i));
    # 大塊高地內部留空，避免整片變成不可進入
    if all(q in wall for q in A[i]) and len(A[i])>4 and h[i]<97:wall.discard(int(i))
for rep in range(6):
    cs=comps(wall);big=[c for c in cs if len(c)>=1]
    bad=[c for c in cs[1:] if any(q in wall for i in c for q in A[i])]
    if not bad:break
    for c in bad:
        # 打通一格到外界
        D={i:0 for i in c};Q=[(0,i) for i in c];heapq.heapify(Q);pv={};inn=set(c)
        while Q:
            d,u=heapq.heappop(Q)
            if u not in wall and u not in inn:
                while u not in inn:wall.discard(u);u=pv[u]
                break
            for q in A[u]:
                nd=d+(1+max(0,h[q]-50)/50 if q in wall else .01)
                if nd<D.get(q,1e9):D[q]=nd;pv[q]=u;heapq.heappush(Q,(nd,q))
for i in np.argsort(-sc):
    if len(wall)>=need:break
    i=int(i)
    if i in wall or i in road:continue
    wall.add(i)
    if len(comps(wall))>base:wall.discard(i)
live=[i for i in range(n) if i not in wall];print('可用',len(live),'山',len(wall),'塊',[len(c) for c in comps(wall)])
# 地形：山丘看高度，森林看原圖的樹
ter=['plain']*n;o=sorted(live,key=lambda i:-(h[i]+(6 if any(q in wall for q in A[i]) else 0)))
for i in o[:int(N*.13)]:ter[i]='mountain'
for i in o[int(N*.13):int(N*.32)]:ter[i]='hill'
tp=np.array([[(t['x']-X0)*S,(t['y']-Y0)*S] for t in json.loads(L[49]) if t['type'] in('palm','deciduous','conifer','swamp')]);tt=cKDTree(tp);dens=[len(x) for x in tt.query_ball_point(C,210)]
nz=gaussian_filter(rng.normal(size=(H//20+2,W//20+2)),13);nz/=nz.std();ds=np.array(dens)/max(1,np.percentile(dens,90))+np.array([nz[int(y//20),int(x//20)] for x,y in C])*.45
for i in sorted([i for i in live if ter[i]=='plain' ],key=lambda i:-ds[i])[:int(N*.24)]:ter[i]='forest'
# 河流：把原圖的河貼到領地邊界
VG=defaultdict(list)
for s,c in m.items():
    if len(c)==2:
        for a,b in(s,s[::-1]):VG[a].append((b,c))
water={p for s,c in m.items() if len(c)==1 for p in s};vk=[v for v in VG];vt=cKDTree(vk);wk=[v for v in vk if v in water];wt=cKDTree(wk);used={};riv=[];RV={str(r['i']):r for r in json.loads(L[32])};rs=set()
for r in sorted(RV.values(),key=lambda r:-r['length']):
    if len(riv)>=70 or str(r['i']) not in geo['R'] or r['length']<52:continue
    cl=T(geo['R'][str(r['i'])][::-1]);ln=LineString(cl);d0=CL.distance(Point(cl[0]))
    if d0>90:continue
    a=vk[vt.query(cl[0])[1]];e=cl[-1];pu=[v for v in used]
    b=wk[wt.query(e)[1]];bd=math.dist(b,e)
    if pu:
        j=min(pu,key=lambda v:math.dist(v,e))
        if math.dist(j,e)<bd or bd>260:b=j;bd=math.dist(j,e)
    if bd>420:continue
    kd=cKDTree(np.array([ln.interpolate(t).coords[0] for t in np.arange(0,ln.length,25)]));D={a:0};Q=[(0,a)];pv={}
    while Q:
        d,u=heapq.heappop(Q)
        if u==b or (u in used and u!=a) :b=u;break
        if d>D[u]:continue
        for v,c in VG[u]:
            k=kd.query(v)[0]/60;nd=d+math.dist(u,v)*(1+k*k)+(0 if not all(x in wall for x in c) else 30)
            if nd<D.get(v,1e18):D[v]=nd;pv[v]=u;heapq.heappush(Q,(nd,v))
    if b not in pv:continue
    o=[b]
    while o[-1]!=a:o.append(pv[o[-1]])
    o=o[::-1]
    if len(o)<12:continue
    for v in o:used[v]=1
    for x,y in zip(o,o[1:]):rs.add((x,y) if x<y else (y,x))
    riv.append([list(v) for v in o])
print('河',len(riv))
RE=set()
for s in rs:
    c=m.get(s,[])
    if len(c)==2:RE.add(tuple(sorted(c)))
# 分區（各約 50 格），大陸與西島分開
LA=[{q:math.dist(C[i],C[q])*(2.1 if tuple(sorted((i,q))) in RE else 1) for q in A[i] if q not in wall} if i not in wall else {} for i in range(n)]
cs=comps(wall);reg=[-1]*n;big=[c for c in cs if len(c)>25];K=[max(1,round(len(c)/50)) for c in big];tot=0
for c,k in zip(big,K):
    cc=C[c];s=[c[0]]
    while len(s)<k:s.append(c[int(np.argmax(np.min([np.hypot(*(cc-C[x]).T) for x in s],axis=0)))])
    w=[0.]*k;best=None;tgt=len(c)/k
    for it in range(240):
        D={};R={};Q=[]
        for a,x in enumerate(s):heapq.heappush(Q,(-w[a],x,a))
        while Q:
            d,u,a=heapq.heappop(Q)
            if u in R:continue
            R[u]=a
            for q,l in LA[u].items():
                if q not in R:
                    nd=d+l
                    if nd<D.get(q,1e18):D[q]=nd;heapq.heappush(Q,(nd,q,a))
        ct=Counter(R.values());sp=max(abs(ct[a]-tgt) for a in range(k))
        if best is None or sp<best[0]:best=(sp,dict(R))
        for a in range(k):w[a]+=(tgt-ct[a])*(2.4 if it<160 else 1.2)
        if it<70 and it%5==4:
            for a in range(k):
                mm=[u for u in R if R[u]==a]
                if mm:z=C[mm].mean(0);s[a]=mm[int(np.argmin(np.hypot(*(C[mm]-z).T)))]
    for u,a in best[1].items():reg[u]=tot+a
    tot+=k
lv=[i for i in live if reg[i]>=0];kt=cKDTree(C[lv])
for i in live:
    if reg[i]<0:reg[i]=reg[lv[kt.query(C[i])[1]]]
cen=sorted([(a,*C[[i for i in live if reg[i]==a]].mean(0)) for a in range(tot)],key=lambda c:c[2]);per=10;od=[c for i in range(0,tot,per) for c in sorted(cen[i:i+per],key=lambda c:c[1])];num={c[0]:i+1 for i,c in enumerate(od)};z=Counter(reg[i] for i in live);print('區',tot,min(z.values()),max(z.values()))
ix={c:i for i,c in enumerate(live)};pol=lambda p:[[round(x),round(y)] for k,(x,y) in enumerate(p.exterior.coords[:-1])]
out=dict(id='continent_3000',name='',width=W,height=H,rivers=riv,barriers=[pol(P[i]) for i in sorted(wall)],states=[dict(id=f's{i}',name=str(i+1)) for i in range(tot)],provinces=[dict(id=f'p{ix[i]}',name='',stateId=f's{num[reg[i]]-1}',terrain=ter[i],owner=0,gold=3,industry=1,city=None,coastal=i in coastc,anchor=[round(v) for v in C[i]],polygon=pol(P[i]),neighbors=[dict(id=f'p{ix[q]}',border='river' if tuple(sorted((i,q))) in RE else 'normal') for q in A[i] if q not in wall]) for i in live])
json.dump(out,open('world.json','w'));
