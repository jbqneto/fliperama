from pathlib import Path
import math, html, cairosvg
root=Path(__file__).resolve().parents[1]; A=root/'assets'; R=root/'references'; A.mkdir(exist_ok=True); R.mkdir(exist_ok=True)
def svg(w,h,body):return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#263c35"/><stop offset="1" stop-color="#101b19"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffbe66" stop-opacity=".4"/><stop offset="1" stop-color="#ffbe66" stop-opacity="0"/></radialGradient></defs>{body}</svg>'
def save(folder,name,w,h,b):
 s=svg(w,h,b);(folder/(name+'.svg')).write_text(s);cairosvg.svg2png(bytestring=s.encode(),write_to=str(folder/(name+'.png')))
def rect(x,y,w,h,fill,rx=0,stroke='none',sw=1):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
def text(x,y,t,size=24,color='#e7d4b0',weight='normal',anchor='start'):return f'<text x="{x}" y="{y}" font-family="DejaVu Sans,sans-serif" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{html.escape(str(t))}</text>'
def poly(points,fill,stroke='none',sw=1):return '<polygon points="'+' '.join(f'{x:.2f},{y:.2f}' for x,y in points)+f'" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'
def ellipse(x,y,rx,ry,c):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}"/>'
def dark(c,f):return '#'+''.join(f'{round(int(c[i:i+2],16)*f):02x}' for i in [1,3,5])
class Iso:
 def __init__(self,x,y,s):self.x=x;self.y=y;self.s=s;self.o=[]
 def p(self,x,z,h=0):return self.x+(x-z)*self.s,self.y+(x+z)*self.s*.5-h*self.s
 def box(self,x,z,h,w,d,hh,c):
  p=self.p; a,b,cc,e=[p(*v) for v in [(x,z,h),(x+w,z,h),(x+w,z+d,h),(x,z+d,h)]]; at,bt,ct,et=[p(*v) for v in [(x,z,h+hh),(x+w,z,h+hh),(x+w,z+d,h+hh),(x,z+d,h+hh)]]
  self.o.append(poly([b,cc,ct,bt],dark(c,.65),'#49392d',.5)+poly([e,cc,ct,et],dark(c,.82),'#49392d',.5)+poly([at,bt,ct,et],c,'#49392d',.5))
 def table(self,x,z):
  for dx,dz in [(.05,.05),(.78,.05),(.05,.78),(.78,.78)]:self.box(x+dx,z+dz,0,.12,.12,.69,'#795236')
  self.box(x,z,.68,.94,.94,.12,'#b58650')
  self.box(x+.15,z+.16,.8,.25,.25,.035,'#c7c1a8');self.box(x+.58,z+.48,.8,.16,.16,.13,'#b78d50')
 def chair(self,x,z):
  for dx,dz in [(0,0),(.38,0),(0,.38),(.38,.38)]:self.box(x+dx,z+dz,0,.08,.08,.4,'#745039')
  self.box(x,z,.39,.46,.46,.09,'#b38b56');self.box(x,z,.45,.46,.085,.55,'#8e653e')
 def barrel(self,x,z):
  self.box(x,z,0,.67,.67,.77,'#936337');self.box(x-.015,z-.015,.13,.70,.70,.085,'#535654');self.box(x-.015,z-.015,.60,.70,.70,.08,'#535654');self.box(x+.025,z+.025,.77,.62,.62,.035,'#b78b52')
 def stove(self,x,z):
  self.box(x,z,0,1.3,1,.85,'#777a71');self.box(x+.08,z+.06,.84,1.12,.88,.12,'#555a58');self.box(x+.24,z+.2,.96,.46,.46,.24,'#333b3a');self.box(x+.28,z+.24,1.2,.38,.38,.035,'#8e937f')
 def counter(self,x,z):self.box(x,z,0,1.55,.65,.82,'#8a5e39');self.box(x-.04,z-.04,.82,1.63,.73,.11,'#bd9662')
 def person(self,x,z,col,skin='#cfab83',h=1):
  self.box(x+.02,z+.08,0,.15,.25,.48*h,'#4c4034');self.box(x+.24,z+.08,0,.15,.25,.48*h,'#4c4034');self.box(x,z,.47*h,.43,.36,.48*h,col);self.box(x+.08,z+.045,.95*h,.28,.28,.33*h,skin);self.box(x+.055,z+.02,1.24*h,.33,.32,.11*h,'#514331')
 def out(self):return ''.join(self.o)
# Asset thumbnails: transparent PNG/SVG, original icon art not models
for name,fn,origin,scale in [('table',lambda i:i.table(0,0),(256,310),175),('chair',lambda i:i.chair(0,0),(256,335),220),('barrel',lambda i:i.barrel(0,0),(256,320),205),('stove',lambda i:i.stove(0,0),(230,330),155),('counter',lambda i:i.counter(0,0),(195,330),165)]:
 i=Iso(*origin,scale);fn(i);save(A,name,512,512,ellipse(256,376,175,35,'#171c1940')+i.out())
# character icons and front/side technical design board
roles=[('cook','#a8a28a','#d7ad84','Cozinheiro'),('waiter','#557769','#c49b78','Atendente'),('guest','#a1714c','#b48765','Cliente')]
for name,col,skin,label in roles:
 i=Iso(250,385,230);i.person(0,0,col,skin);save(A,name,512,512,i.out())
# useful icon grid and asset board
b=rect(0,0,1600,1000,'#1b2522')+text(55,70,'HEARTH & ALE  /  ASSET STUDIES',35,weight='bold')+text(55,112,'Original vector concepts • muted oak, iron, linen and warm stone • not 3D meshes',23,'#a8b5a5')
for j,(name,fn) in enumerate([('TABLE',lambda i:i.table(0,0)),('CHAIR',lambda i:i.chair(0,0)),('BARREL',lambda i:i.barrel(0,0)),('STOVE',lambda i:i.stove(0,0)),('COUNTER',lambda i:i.counter(0,0))]):
 x=55+(j%3)*510;y=160+(j//3)*395;b+=rect(x,y,480,365,'#26332d',14,'#536351');i=Iso(x+220,y+230,125);fn(i);b+=i.out()+text(x+24,y+45,name,23,weight='bold')
# palette
x=1075;y=555;b+=rect(x,y,480,365,'#26332d',14,'#536351')+text(x+24,y+45,'MATERIAL PALETTE',23,weight='bold')
for j,(c,n) in enumerate([('#b58650','Oak'),('#795236','Dark timber'),('#777a71','Stone'),('#a8a28a','Linen'),('#557769','Sage'),('#a1714c','Leather')]):
 yy=y+70+j*45;b+=rect(x+25,yy,58,32,c,4)+text(x+100,yy+24,n+'  '+c,19)
save(R,'furniture-style-board',1600,1000,b)
# Character front and profile, clean silhouette sheets
b=rect(0,0,1600,1000,'#e6decb')+text(55,75,'CHARACTER DESIGN / ROLE READABILITY',34,'#382f26','bold')+text(55,120,'Simplified silhouettes • shared humanoid rig • separate clothing materials',23,'#655749')
for j,(name,c,skin,label) in enumerate(roles):
 x=60+j*505;b+=rect(x,160,470,760,'#f1e9d8',14,'#a89a83')+text(x+25,204,label,26,'#342d26','bold')
 for k,side in enumerate([False,True]):
  cx=x+135+k*206; y=330; b+=ellipse(cx,806,70,12,'#c5b9a2')
  # boots, pants, torso, arms, head
  if not side:
   b+=rect(cx-52,y+294,44,174,'#63513d',12)+rect(cx+8,y+294,44,174,'#63513d',12)+rect(cx-58,y+440,54,34,'#40352a',6)+rect(cx+4,y+440,54,34,'#40352a',6)
   b+=poly([(cx-70,y+138),(cx+70,y+138),(cx+83,y+300),(cx-83,y+300)],c,'#645642',2)+rect(cx-90,y+147,35,139,dark(c,.86),15)+rect(cx+55,y+147,35,139,dark(c,.86),15)+rect(cx-89,y+275,34,41,skin,10)+rect(cx+55,y+275,34,41,skin,10)
   b+=rect(cx-42,y+32,84,108,skin,25)+rect(cx-46,y+22,92,42,'#514331',12)
   if name=='cook':b+=rect(cx-55,y,110,43,'#e5d7b6',10)+rect(cx-45,y+166,90,134,'#dcd1b5',8)
   if name=='waiter':b+=rect(cx-41,y+177,82,121,'#e3d4b7',5)
   if name=='guest':b+=poly([(cx-70,y+145),(cx-12,y+183),(cx+72,y+146),(cx+55,y+212),(cx-63,y+207)],'#745140')
   b+=ellipse(cx-14,y+88,3,4,'#44392e')+ellipse(cx+14,y+88,3,4,'#44392e')
  else:
   b+=rect(cx-24,y+294,49,174,'#63513d',12)+rect(cx-24,y+440,75,34,'#40352a',6)+rect(cx-42,y+140,82,160,c,12)+rect(cx-15,y+155,35,140,dark(c,.86),12)+rect(cx-12,y+278,32,39,skin,9)+rect(cx-37,y+32,74,108,skin,22)+rect(cx-40,y+22,78,42,'#514331',12)+poly([(cx+33,y+82),(cx+50,y+94),(cx+33,y+101)],skin)
   if name=='cook':b+=rect(cx-49,y,100,43,'#e5d7b6',10)+rect(cx+20,y+169,22,126,'#dcd1b5',4)
   if name=='waiter':b+=rect(cx+20,y+177,22,119,'#e3d4b7',4)
  b+=text(cx,861,'SIDE' if side else 'FRONT',18,'#655749',anchor='middle')
save(R,'character-turnaround',1600,1000,b)
# Full gameplay reference concept
b=rect(0,0,1600,900,'url(#bg)')
i=Iso(640,210,41)
# floor and wall
for z in range(10):
 for x in range(12):i.box(x,z,-.2,1,1,.2,['#806349','#866a4d','#8e6e4d','#785b43'][(x+z*3)%4])
for x in range(12):
 i.box(x,0,0,1,.12,2.4,'#c2af8c');i.box(x,0,0,.12,.2,2.4,'#66452f')
for z in range(10):
 i.box(0,z,0,.12,1,2.4,'#aa987a');i.box(0,z,0,.2,.12,2.4,'#66452f')
# entrance visually mark on wall x=0 z=5; overlay wood door
 i.box(0,z,2.35,.2,1,.15,'#65432e')
i.box(.13,5,0,.09,.92,1.9,'#694631')
for x in range(12):i.box(x,0,2.35,1,.2,.15,'#65432e')
# fixtures and table sets painter sort by x+z
objects=[]
for cx,cz in [(3,3),(7,6)]:
 objects.append((cx+cz,lambda cx=cx,cz=cz:i.table(cx+.05,cz+.05)))
 for dx,dz in [(1,0),(-1,0),(0,1),(0,-1)]:objects.append((cx+dx+cz+dz,lambda x=cx+dx,z=cz+dz:i.chair(x+.27,z+.27)))
for x,z,col in [(3.2,3.3,'#a1714c'),(4.3,4.2,'#777c50'),(7.3,5.25,'#835f79'),(8.25,6.3,'#b0966e'),(6.1,3.7,'#557769'),(10,1.1,'#a8a28a'),(1.0,5.5,'#756b53')]:objects.append((x+z,lambda x=x,z=z,col=col:i.person(x,z,col)))
objects.extend([(11,lambda:i.stove(10.3,.15)),(12,lambda:i.counter(9.3,2.2)),(10,lambda:i.barrel(8.7,.45)),(11,lambda:i.barrel(9.5,.45))])
for _,fn in sorted(objects,key=lambda x:x[0]):fn()
b+=i.out()
# HUD bars
b+=rect(0,0,1600,88,'#211b15')+rect(0,85,1600,3,'#a88959')+text(35,52,'HEARTH & ALE',32,'#e4bf79','bold')
for x,lab,val,col in [(365,'GOLD','500','#e7c181'),(575,'DAILY PROFIT','+118','#a7c996'),(800,'GUESTS','5 / 8','#e7d4b0'),(1010,'SATISFACTION','76%','#a7c996'),(1260,'DAY 01','17:20','#e7d4b0')]:b+=text(x,28,lab,15,'#a99a83')+text(x,58,val,26,col,'bold')
b+=rect(1195,118,365,254,'#211c16',12,'#8e7650',2)+text(1220,155,'OPERATION',21,weight='bold')
for j,(lab,val,frac,c) in enumerate([('Occupancy','5 / 8',.625,'#9fb58a'),('Satisfaction','76%',.76,'#9fb58a'),('Waiting orders','3',.35,'#d7ad69')]):
 y=192+j*60;b+=text(1220,y,lab,19)+text(1535,y,val,19,anchor='end')+rect(1220,y+12,315,7,'#4b4133',4)+rect(1220,y+12,315*frac,7,c,4)
b+=rect(1195,390,365,105,'#211c16',12,'#8e7650',2)+text(1220,424,'SERVICE NOTE',18,'#d7ad69','bold')+text(1220,459,'3 guests waiting for service',17)
b+=rect(0,810,1600,90,'#211b15')+rect(0,810,1600,3,'#a88959')
for x,lab in [(40,'STAFF'),(220,'TABLES'),(400,'FINANCES')]:b+=rect(x,827,160,54,'#423325',7,'#94764d')+text(x+80,860,lab,19,anchor='middle')
b+=text(700,860,'DAY 01  ·  OPEN',22,'#d8bd8a','bold')
for j,lab in enumerate(['PAUSE','1×','2×','4×','8×']):
 x=1090+j*94;b+=rect(x,827,86,54,'#785934' if j==1 else '#423325',7,'#94764d')+text(x+43,860,lab,18,anchor='middle')
b+=text(35,785,'VISUAL TARGET  /  CONCEPT ILLUSTRATION  —  NOT A GAME SCREENSHOT',15,'#b7bfb0')
save(R,'gameplay-hud-concept',1600,900,b)
# grid blueprint matching actual source coordinates (check defaults separately)
b=rect(0,0,1600,1000,'#1e2a26')+text(55,68,'CONSTRUCTION GRID / 12 × 10',35,weight='bold')+text(55,110,'Top-down logic reference • 1 cell = 1 world unit (1 m) • not screen pixels',23,'#a8b5a5')
ox,oy,s=80,190,67
for z in range(10):
 for x in range(12):b+=rect(ox+x*s,oy+z*s,s-2,s-2,'#425044',2)
for x,z in [(10,0),(11,0),(11,1),(11,2)]:b+=rect(ox+x*s,oy+z*s,s-2,s-2,'#7c7568',3)
for x,z,label,col in [(0,5,'E','#5b8b76'),(10,1,'K','#d3ac69')]:b+=rect(ox+x*s,oy+z*s,s-2,s-2,col,4)+text(ox+x*s+s/2,oy+z*s+43,label,27,'#17231d','bold','middle')
for cx,cz in [(3,3),(7,6)]:
 for dx,dz in [(0,0),(-1,0),(1,0),(0,1),(0,-1)]:
  x,z=cx+dx,cz+dz;b+=rect(ox+x*s+5,oy+z*s+5,s-12,s-12,'#b48655' if dx==dz==0 else '#d3b27e',5)+text(ox+x*s+s/2,oy+z*s+43,'T' if dx==dz==0 else 'C',24,'#31291f','bold','middle')
for x in range(12):b+=text(ox+x*s+s/2,oy-15,x,18,anchor='middle')
for z in range(10):b+=text(ox-18,oy+z*s+43,z,18,anchor='middle')
b+=rect(950,190,595,670,'#29372e',14,'#536351')+text(980,243,'PLACEMENT RULES',29,weight='bold')
for j,(lab,col,desc) in enumerate([('T','#b48655','Table center'),('C','#d3b27e','Seat: cardinal neighbor'),('E','#5b8b76','Reserved entrance'),('K','#d3ac69','Reserved kitchen service point'),('','#7c7568','Fixed obstacle'),('','#425044','Walkable tile')]):
 y=285+j*66;b+=rect(980,y,48,48,col,4)+text(1004,y+31,lab,20,'#253127','bold','middle')+text(1050,y+31,desc,22)
b+=text(980,730,'No overlap. All seats need access.',21)+text(980,766,'Reject a layout that blocks the kitchen.',21)+text(980,808,'Crowding reduces comfort and throughput.',19,'#b6c4ac')
save(R,'construction-grid',1600,1000,b)
