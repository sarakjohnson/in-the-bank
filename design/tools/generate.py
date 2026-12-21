#!/usr/bin/env python3
"""Generate original, editable SVG concepts. Python standard library only."""
from pathlib import Path
import base64, html, json

ROOT = Path(__file__).resolve().parents[1]
P = {'background':'#F5F4F9','surface':'#FFFFFF','ink':'#131313','warm-blush':'#EEDBD1','soft-olive':'#8E9867','periwinkle':'#BEC8F9','sea-glass':'#C9E0DD','butter-yellow':'#F3DE8A','dusty-coral':'#E29480','cornflower':'#7DA3D6'}
B,W,I,BL,O,PE,SE,Y,CO,CB = P.values()
FONT = base64.b64encode((ROOT/'fonts/PlusJakartaSans-Variable.ttf').read_bytes()).decode()
assets=[]
def esc(s): return html.escape(str(s),quote=True)
class SVG:
    def __init__(self,w=390,h=844,title='In the Bank concept'):
        self.w,self.h,self.parts=w,h,[]
        self.title=title
    def raw(self,s): self.parts.append(s)
    def rect(self,x,y,w,h,fill=W,r=0,stroke=None,sw=1):
        self.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}"' if stroke else '')+'/>' )
    def text(self,x,y,s,size=15,weight=400,fill=I,anchor='start',tracking=None):
        self.raw(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"'+(f' letter-spacing="{tracking}"' if tracking is not None else '')+f'>{esc(s)}</text>')
    def lines(self,x,y,lines,size=15,weight=400,step=None,fill=I):
        for n,line in enumerate(lines): self.text(x,y+n*(step or size*1.45),line,size,weight,fill)
    def path(self,d,stroke=I,sw=1.6,fill='none'):
        self.raw(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>')
    def circle(self,x,y,r,fill=W,stroke=None):
        self.raw(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="1.5"' if stroke else '')+'/>' )
    def icon(self,name,x,y,size=24,color=I):
        paths={
          'arrow':'M5 19 19 5 M5 5h14v14',
          'chevron':'m9 6 6 6-6 6',
          'back':'m14 5-7 7 7 7 M7 12h14',
          'check':'m5 12 4 4L19 6',
          'home':'m3 10 9-7 9 7v10h-6v-6H9v6H3Z',
          'plan':'M5 5h14v16H5Z M8 2v6 M16 2v6 M5 11h14 M9 15h1 M14 15h1',
          'pot':'M4 9h16v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z M2 10h2 M20 10h2 M7 5h10 M12 3v2',
          'shop':'m5 8 2 13h10l2-13Z M8 9V6a4 4 0 0 1 8 0v3',
          'bank':'M4 4h16v16H4Z M8 4v16 M4 9h16 M13 14h3',
          'package-check':'m3 7 9-4 9 4-9 4Z M3 7v10l9 4 9-4V7 M12 11v10 m3-7 2 2 4-4',
          'package-minus':'m3 7 9-4 9 4-9 4Z M3 7v10l9 4 9-4V7 M12 11v10 M15 15h5',
          'snow':'M12 2v20 M3.3 7l17.4 10 M3.3 17 20.7 7 M9 4l3 3 3-3 M9 20l3-3 3 3 M4 10l4-1-1-4 M20 14l-4 1 1 4 M7 19l1-4-4-1 M17 5l-1 4 4 1',
          'clock-alert':'M13 3a9 9 0 1 0 8 13 M12 7v5l3 2 M20 3v6 M20 12h.01',
          'clock':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2',
          'copy':'M8 8h12v13H8Z M5 17H3V3h12v2',
          'plus':'M12 4v16 M4 12h16',
          'sliders':'M3 7h18 M3 17h18 M8 4v6 M16 14v6',
          'down':'M12 4v16 m-6-6 6 6 6-6',
          'close':'m6 6 12 12 M18 6 6 18',
          'sun':'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 1v2 M12 21v2 M1 12h2 M21 12h2 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2',
          'flag':'M5 22V3l14 3-14 6',
          'lock':'M5 10h14v11H5Z M8 10V6a4 4 0 0 1 8 0v4',
        }
        self.raw(f'<g transform="translate({x} {y}) scale({size/24})">')
        self.path(paths.get(name,paths['pot']),color)
        self.raw('</g>')
    def button(self,x,y,w,label,fill=I,h=46,icon=None):
        self.rect(x,y,w,h,fill,22)
        fg=W if fill==I else I
        self.text(x+w/2-(10 if icon else 0),y+h/2+5,label,14,600,fg,'middle')
        if icon:self.icon(icon,x+w-33,y+(h-20)/2,20,fg)
    def pill(self,x,y,label,fill=B,icon=None,w=None):
        w=w or len(label)*6.5+(39 if icon else 22)
        self.rect(x,y,w,30,fill,15)
        if icon:self.icon(icon,x+9,y+7,16)
        self.text(x+(31 if icon else 11),y+20,label,11,600)
    def save(self,path,kind='screen'):
        out=ROOT/path;out.parent.mkdir(parents=True,exist_ok=True)
        style=f"@font-face{{font-family:'Plus Jakarta Sans';src:url(data:font/ttf;base64,{FONT}) format('truetype');font-weight:200 800;font-style:normal}}text{{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}}"
        svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" role="img" aria-labelledby="title desc"><title id="title">{esc(self.title)}</title><desc id="desc">Conceptual mobile design. All quantities and progress are synthetic examples; controls are illustrative.</desc><defs><style>{style}</style></defs>'+''.join(self.parts)+'</svg>'
        out.write_text(svg)
        assets.append({'file':path,'width':self.w,'height':self.h,'kind':kind,'title':self.title})

def status(s):
    s.rect(0,0,s.w,s.h,B)
    s.text(24,29,'9:41',13,600)
    x=s.w-73
    for n,h in enumerate([4,7,10,13]):s.rect(x+n*4,29-h,2.5,h,I,1)
    s.path(f'M{s.w-51} 20q6-6 12 0 M{s.w-48} 23q3-3 6 0')
    s.rect(s.w-31,17,17,10,B,3,I);s.rect(s.w-29,19,12,6,I,1);s.rect(s.w-13,20,2,4,I,1)
    s.rect(s.w/2-58,s.h-12,116,4,I,2)
def brand(s,label='in the bank.'):
    for dx,dy,col in [(0,0,O),(10,0,PE),(0,10,SE),(10,10,CO)]:s.rect(20+dx,58+dy,8,8,col,3)
    s.text(49,74,label,16,600,tracking=-.5)
def nav(s,active):
    s.rect(16,740,358,76,W,32)
    for n,(label,ico) in enumerate([('Today','home'),('Plan','plan'),('Cook','pot'),('Shop','shop'),('Bank','bank')]):
        x=24+n*70
        if label==active:s.rect(x,748,62,58,I,24)
        s.icon(ico,x+20,756,22,W if label==active else I)
        s.text(x+31,797,label,10,600,W if label==active else I,'middle')
def bowl(s,x,y,scale=1):
    s.raw(f'<g transform="translate({x} {y}) scale({scale})">')
    s.path('M4 45q30 12 62 0-3 28-31 28T4 45Z')
    s.path('M34 48Q12 32 17 14q20 5 17 34 M34 48Q43 14 61 19 59 39 34 48 M34 48Q24 12 40 3 48 22 34 48')
    s.raw('</g>')

def today():
    s=SVG(title='Today dashboard — pastel meal planning');status(s);brand(s)
    s.pill(271,53,'Day 02 / 26',W,w=99)
    s.text(20,111,'MONDAY, NOV 30',11,600,tracking=1.1)
    s.lines(20,157,['A good day to','eat well.'],38,500,43)
    s.text(21,220,'Settling into your new routine.',13)
    bowl(s,287,130,.9)
    s.rect(20,240,350,202,PE,32)
    s.text(40,269,"TONIGHT’S DINNER",11,600,tracking=.8)
    s.lines(40,304,['Salmon cakes &','crispy potatoes'],27,500,32)
    s.text(40,362,'Mediterranean · 30 minutes',13)
    s.circle(329,272,21,W);s.icon('arrow',318,261,22)
    s.rect(40,380,310,1,I);s.text(40,403,"TOMORROW’S LUNCH",10,600,tracking=.6)
    s.text(40,425,'Leftover salmon cakes',15,500)
    s.rect(20,454,204,126,SE,30);s.icon('package-check',39,472,24)
    s.text(40,521,'Weekly Cookup',17,600);s.text(40,550,'6 of 9 tasks done',13)
    s.rect(40,560,163,4,W,2);s.rect(40,560,109,4,I,2)
    s.rect(236,454,134,126,W,30);s.icon('shop',253,473,24)
    s.lines(254,524,['Shopping','list'],17,500,21);s.text(254,564,'Ready for the week',10)
    s.rect(20,592,350,128,BL,30);s.text(40,621,'Daily reflection',12,600)
    s.lines(40,651,['How are you','feeling today?'],23,500,27)
    s.circle(329,668,21,W);s.icon('arrow',319,658,20)
    nav(s,'Today');s.save('mockups/01-today-dashboard.svg')

STATES={
 'not-prepared':dict(label='Not prepared',icon='pot',color=B,available='0 cup available',title=['Make Sunshine','Sauce'],body=['Prepare ½ cup for','this meal. Expand the','component recipe.'],saved='No prep time saved',action='Make component',num='04'),
 'partial':dict(label='Partially prepared',icon='package-minus',color=Y,available='¼ cup available',title=['Use some.','Make the rest.'],body=['Use the available','¼ cup and prepare','another ¼ cup.'],saved='Est. 5 min saved',action='Prepare missing ¼ cup',num='05'),
 'ready':dict(label='Ready to use',icon='package-check',color=SE,available='½ cup available',title=['Retrieve &','measure'],body=['Measure ½ cup of','prepared Sunshine','Sauce from the fridge.'],saved='Est. 10 min saved',action='Mark step complete',num='06'),
 'frozen':dict(label='Frozen · thaw first',icon='snow',color=PE,available='½ cup frozen',title=['Retrieve &','safely thaw'],body=['Thaw the required','½ cup using suitable','food-safety guidance.'],saved='Time saved: not estimated',action='View batch details',num='07'),
 'storage-check':dict(label='Check storage',icon='clock-alert',color=CO,available='0 cup usable',title=['Check before','you cook'],body=['Verify usability or','prepare a fresh ½ cup.','Flagged stock excluded.'],saved='No prep time saved',action='Review or make fresh',num='08'),
}
def cook(state='ready',main=False):
    a=STATES[state];s=SVG(title=f'Cook Mode — {a["label"]}');status(s)
    s.icon('back',20,55);s.text(57,73,'COOK MODE',11,600,tracking=1)
    s.pill(263,52,'Screen awake',W,w=108)
    s.text(20,110,'FRIDAY · ASIAN',11,500,tracking=.7)
    s.text(20,149,'Tofu Pad Thai',32,500,tracking=-1)
    s.text(20,176,'30 min · 3 servings · Well Fed-inspired',12)
    s.raw('<a href="https://meljoulwan.com/2011/05/08/paleo-pad-thai/">')
    s.text(20,200,'Melissa Joulwan · Original source ↗',12,600)
    s.raw('</a>')
    s.text(20,219,'Original, untested adaptation · demo directions',10)
    s.pill(20,232,'−  3 servings  +',W,w=132);s.pill(164,232,'3 variations',W,w=102)
    s.icon('copy',335,235,23)
    # 358px content area: 136px pinned ingredients / 222px instructions.
    s.rect(16,278,136,404,W,24)
    s.text(28,303,'Ingredients',14,600)
    s.rect(28,317,112,1,B)
    for y,qty,name in [(343,'14 oz',['Firm tofu']),(406,'1 medium',['Spaghetti','squash']),(560,'1 whole',['Lime'])]:
        s.text(28,y,qty,16,600);s.lines(28,y+23,name,15,400,20)
    s.rect(24,461,120,79,a['color'],18)
    s.icon(a['icon'],32,472,18);s.text(58,487,'½ cup',15,600)
    s.lines(32,509,['Sunshine','Sauce'],15,500,19)
    s.text(28,637,'Tap to check off',10)
    s.circle(35,659,7,B,I);s.icon('check',28,652,14)
    s.text(49,663,'Used ingredient',9)
    s.text(166,299,'Instructions',14,600);s.text(366,299,'↓',17,400,anchor='end')
    s.text(166,327,'STEP 01 · COMPLETE',10,600)
    s.text(166,349,'Prepare the squash',15,500)
    s.text(166,370,'Roast; scrape into strands.',11)
    s.rect(160,388,214,228,a['color'],24)
    s.icon(a['icon'],175,402,20);s.text(202,417,a['label'],10,600)
    s.text(175,440,'STEP 02 · COMPONENT',9,600,tracking=.3)
    s.lines(175,466,a['title'],20,500,25)
    s.lines(175,520,a['body'],15,400,20)
    s.text(175,584,a['available'],11,600)
    s.text(175,603,a['saved'],10)
    s.text(166,640,'STEP 03',10,600);s.text(166,665,'Crisp the tofu',16,500)
    s.rect(369,321,3,55,I,2)
    s.button(20,686,292,a['action'],h=44)
    s.text(349,714,'Override',10,600,anchor='middle')
    nav(s,'Cook')
    name='02-cook-mode-split-screen' if main else f'{a["num"]}-prep-{state}'
    s.save(f'mockups/{name}.svg')

def drawer():
    s=SVG(320,844,'Cook Mode — narrow-screen ingredient drawer');status(s)
    s.icon('back',20,55);s.text(56,73,'COOK MODE',11,600,tracking=1)
    s.text(20,124,'Tofu Pad Thai',29,500,tracking=-1)
    s.text(20,153,'30 min · 3 servings',13)
    s.raw('<a href="https://meljoulwan.com/2011/05/08/paleo-pad-thai/">')
    s.text(20,176,'Melissa Joulwan · Original source ↗',12,600)
    s.raw('</a>')
    s.text(20,195,'Original, untested adaptation · demo',10)
    s.pill(20,211,'Ingredients · 4',W,'down',156)
    s.text(20,267,'STEP 02',11,600)
    s.lines(20,301,['Retrieve & measure','Sunshine Sauce'],24,500,30)
    s.lines(20,373,['Measure ½ cup of prepared sauce.','Keep quantities close as you cook.'],15,400,23)
    s.rect(0,420,320,424,W,32);s.rect(134,433,52,4,I,2)
    s.text(20,472,'Ingredients',24,500);s.icon('close',274,450)
    s.text(20,497,'3 servings · current step highlighted',12)
    for y,qty,name in [(535,'14 oz','Firm tofu'),(587,'1 medium','Spaghetti squash'),(703,'1 whole','Lime')]:
        s.text(24,y,qty,16,600);s.text(133,y,name,15)
    s.rect(12,609,296,65,SE,20);s.text(24,637,'½ cup',16,600)
    s.text(133,637,'Sunshine Sauce',15,600);s.icon('package-check',25,648,18)
    s.text(53,662,'Ready to use',12)
    s.button(20,752,280,'Back to instructions',h=48)
    s.rect(102,832,116,4,I,2)
    s.save('mockups/03-cook-mode-ingredient-drawer.svg')

def inventory():
    s=SVG(title='Ready to Cook — prepared component inventory');status(s);brand(s)
    s.text(20,126,'Ready to',38,500,tracking=-1.5);s.text(20,170,'cook.',38,500,tracking=-1.5)
    s.lines(20,199,['A little work now. Less work later.'],13)
    s.circle(346,149,24,I);s.icon('plus',334,137,24,W)
    s.pill(20,217,'All batches',I,w=100); # black pill needs white text
    s.rect(20,217,100,30,I,15);s.text(70,237,'All batches',11,600,W,'middle')
    s.pill(128,217,'Fridge',W,w=78);s.pill(214,217,'Freezer',W,w=82)
    cards=[(262,SE,'package-check','Sunshine Sauce','Ready to use','¼ cup free · ½ cup reserved','Fridge · batch SS-02'),(389,Y,'package-minus','Cooked grains','Partially prepared','1 cup free · 1 cup still needed','Fridge · batch CG-01'),(516,PE,'snow','Parboiled potatoes','Frozen · thaw first','2 cups frozen · excluded until usable','Freezer · batch PP-01')]
    for y,col,ico,title,label,qty,loc in cards:
        s.rect(20,y,350,115,col,28);s.icon(ico,38,y+18,23)
        s.text(72,y+34,title,18,500);s.text(38,y+58,label,12,600)
        s.text(38,y+81,qty,12);s.text(38,y+101,loc,10)
        s.icon('chevron',332,y+42,20)
    s.rect(20,643,350,77,CO,26);s.icon('clock-alert',36,661,24)
    s.text(73,669,'Steam-sautéed vegetables',15,500)
    s.text(73,691,'Check storage · 0 cups usable',11,600)
    s.text(73,708,'Review this batch before allocating',10)
    nav(s,'Cook');s.save('mockups/09-ready-to-cook-inventory.svg')

def batch():
    s=SVG(title='Ready to Cook — batch detail and confirmed consumption');status(s)
    s.icon('back',20,55);s.text(57,73,'READY TO COOK',11,600,tracking=1)
    s.lines(20,126,['Sunshine','Sauce'],36,500,42)
    s.pill(20,187,'Ready to use',SE,'package-check',141)
    s.text(20,236,'Batch SS-02',13,600);s.text(370,236,'Adjust quantity ↗',12,500,anchor='end')
    s.rect(20,251,350,145,SE,30)
    for x,val,label in [(40,'¼','free'),(148,'½','reserved'),(256,'¼','consumed')]:
        s.text(x,306,val,38,500);s.text(x,332,'cup',13);s.text(x,365,label,12,600)
    s.text(20,424,'Prepared 1 cup · remaining ¾ cup',14,600)
    s.lines(20,453,['Prepared Dec 2 · by Household member A','Fridge · example use-by Dec 5'],12,400,23)
    s.text(20,509,'Reserved for',11,600,tracking=.8)
    s.rect(20,525,350,75,W,24)
    s.text(40,552,'Friday · Tofu Pad Thai',16,500);s.text(40,578,'½ cup · 3 servings',12)
    s.button(20,612,105,'Freeze',B,h=44);s.button(132,612,111,'Replenish',B,h=44);s.button(250,612,120,'Discard',B,h=44)
    s.button(20,673,350,'Confirm ½ cup used',I,h=48)
    s.lines(195,742,[],12)
    s.text(195,750,'Only confirmation deducts inventory.',12,500,anchor='middle')
    s.text(195,773,'Opening a recipe leaves stock unchanged.',11,anchor='middle')
    s.save('mockups/10-ready-to-cook-batch-details.svg')

def art(s,x,y,w,h):
    s.rect(x,y,w,h,BL)
    s.circle(x+w*.18,y+h*.20,w*.31,PE)
    s.circle(x+w*.83,y+h*.18,w*.23,CO)
    s.path(f'M{x} {y+h*.6} Q{x+w*.5} {y+h*.03} {x+w} {y+h*.51} L{x+w} {y+h}H{x}Z',sw=0,fill=O)
    s.path(f'M{x} {y+h*.88} Q{x+w*.45} {y+h*.3} {x+w} {y+h*.83} L{x+w} {y+h}H{x}Z',sw=0,fill=SE)
    s.circle(x+w*.55,y+h*.46,w*.20,Y)
    s.circle(x+w*.62,y+h*.45,w*.12,BL)
    s.rect(x+w*.15,y+h*.78,w*.12,h*.22,CB,12)
    s.rect(x+w*.73,y+h*.71,w*.16,h*.29,PE,15)
def mosaic(s,x,y,w,h,complete=False,labels=True):
    banked={1,2,3,5,6,7,9,10,11}
    day=0;gap=4;rh=(h-5*gap)/6
    for row,count in enumerate([4,5,4,5,4,4]):
        cw=(w-(count-1)*gap)/count
        for col in range(count):
            day+=1;xx=x+col*(cw+gap);yy=y+row*(rh+gap);cid=f'mosaic-{x}-{y}-{day}'
            s.raw(f'<defs><clipPath id="{cid}"><rect x="{xx}" y="{yy}" width="{cw}" height="{rh}" rx="9"/></clipPath></defs>')
            s.raw(f'<g data-day="{day}" data-banked="{str(complete or day in banked).lower()}" clip-path="url(#{cid})">')
            if complete or day in banked:art(s,x,y,w,h)
            else:s.rect(xx,yy,cw,rh,B)
            s.raw('</g>')
            if labels:s.text(xx+8,yy+rh-8,f'{day:02}',9,600)
def progress(complete=False,concept='mosaic'):
    title={'mosaic':'The December mosaic','vault':'Fill the vault','journey':'Reach the flag'}[concept]
    s=SVG(title=f'Cumulative progress — {title}'+(' completed' if complete else ' in progress'));status(s);brand(s)
    s.text(20,113,'YOUR JOURNEY',11,600,tracking=1)
    s.lines(20,158,['Days in','the bank.'],38,500,43)
    s.pill(249,174,'26 of 26' if complete else '9 of 26',Y,w=121)
    s.rect(20,229,350,362,W,32)
    s.text(40,262,title,16,600);s.text(350,262,'100%' if complete else '35%',16,500,anchor='end')
    if concept=='mosaic':
        mosaic(s,40,283,310,266,complete)
        s.text(40,573,'One tile for every day completed.',11)
    elif concept=='vault':
        s.rect(70,290,250,238,PE,30)
        s.rect(90,309,210,185,B,22,I)
        s.circle(195,357,29,W,I);s.circle(195,357,6,I)
        for dx,dy in [(0,-23),(23,0),(0,23),(-23,0)]:s.path(f'M195 357l{dx} {dy}')
        for n in range(26):
            xx=105+(n%7)*27;yy=443-(n//7)*14
            s.rect(xx,yy,22,8,Y if n<9 else W,4)
        s.path('M111 483h168');s.text(195,518,'9 deposits saved',12,600,anchor='middle')
        s.text(40,563,'Each banked day adds a deposit.',12)
        s.text(40,581,'Your balance never resets.',11)
    else:
        d='M76 515 C76 452 313 527 313 435 S78 407 78 342 H291'
        s.path(d,B,22)
        s.raw(f'<path d="{d}" fill="none" stroke="{O}" stroke-width="22" stroke-linecap="round" pathLength="26" stroke-dasharray="9 26"/>')
        # Find the exact 9/26 path-length position using sampled cubic curves.
        points=[]
        for a,b,c,e in [((76,515),(76,452),(313,527),(313,435)),((313,435),(313,343),(78,407),(78,342))]:
            for j in range(201):
                t=j/200;u=1-t
                points.append(tuple(u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*e[k] for k in (0,1)))
        points.extend((78+(291-78)*j/200,342) for j in range(1,201))
        import math
        lengths=[math.dist(a,b) for a,b in zip(points,points[1:])];target=sum(lengths)*9/26;distance=0
        for pt,delta in zip(points[1:],lengths):
            distance+=delta
            if distance>=target:break
        s.circle(round(pt[0],2),round(pt[1],2),16,Y,I)
        s.icon('flag',287,310,36)
        for xx,yy in [(76,515),(136,479),(223,479)]:s.circle(xx,yy,4,I)
        s.text(40,564,'9 days forward · 17 still to collect',12)
        s.text(40,582,'A pause never takes you backwards.',11)
    s.rect(20,603,350,71,BL if complete else SE,26)
    if complete:
        s.text(40,631,'26 banked',20,500);s.text(190,631,'26 elapsed',20,500)
        s.text(40,656,'A little care, added up. Yours to keep.',12)
    else:
        s.text(40,631,'9 banked',20,500);s.text(190,631,'12 elapsed',20,500)
        s.text(40,656,'3 unbanked days stay neutral. Your progress stays.',10)
    s.button(20,686,350,'Keep this mosaic' if complete else 'Bank today',h=44)
    nav(s,'Bank')
    name='12-bank-mosaic-complete' if complete else {'mosaic':'11-bank-mosaic-progress','vault':'13-progress-vault-alternative','journey':'14-progress-finish-line-alternative'}[concept]
    s.save('mockups/'+name+'.svg')

def statesheet():
    s=SVG(1080,760,'Prep-aware status system — all five states');s.rect(0,0,1080,760,B)
    s.text(40,68,'A step that knows what’s ready.',36,500,tracking=-1)
    s.text(40,102,'Sunshine Sauce · ½ cup required · icon + text + quantity + adapted instruction',15)
    for n,(key,a) in enumerate(STATES.items()):
        y=135+n*111;s.rect(40,y,1000,99,a['color'],28)
        s.icon(a['icon'],60,y+24,30);s.text(109,y+32,a['label'],17,600)
        s.text(109,y+60,a['available'],13);s.text(109,y+80,a['saved'],11)
        s.lines(400,y+30,{'not-prepared':['Make ½ cup of Sunshine Sauce.','Expand the component recipe to begin.'],'partial':['Use the available ¼ cup and prepare another ¼ cup.','Scale only the missing preparation.'],'ready':['Retrieve and measure ½ cup of prepared Sunshine Sauce.','Preparation becomes a retrieval step.'],'frozen':['Retrieve and safely thaw the required quantity.','Frozen stock is not ready until suitably thawed.'],'storage-check':['Verify usability or prepare a fresh batch.','Flagged stock does not count as available.']}[key],14,400,24)
    s.text(40,732,'Synthetic examples. Deduct quantities only after confirmed consumption. Estimates are illustrative.',12)
    s.save('components/prep-status-variants.svg','component')

def palette():
    s=SVG(1080,960,'In the Bank — exact proposed color palette');s.rect(0,0,1080,960,B)
    s.text(40,70,'A little color. A lot of possibility.',38,500,tracking=-1.2)
    s.text(40,105,'Exact proposed tokens · Pescatarian Meal Plan · November 29, 2026',15)
    for n,(name,value) in enumerate(P.items()):
        col=n%5;row=n//5;x=40+col*202;y=146+row*225
        s.rect(x,y,184,150,value,30,stroke=I if value in (W,B) else None,sw=.6)
        s.text(x,y+179,name.replace('-',' ').title(),14,600)
        s.text(x,y+203,value,15)
    s.text(40,640,'Plus Jakarta Sans',40,500,tracking=-1.2)
    s.text(40,679,'Display 36–40 / medium / tight tracking',16)
    s.text(40,713,'Body 15–16 · quantities ½ cup / 14 oz / 3 servings',16,600)
    s.text(40,758,'Cards 28–32px · buttons 20–24px · rounded line icons',15)
    s.text(40,792,'Space 4 / 8 / 12 / 16 / 24 / 32px',15)
    s.rect(40,824,1000,92,W,28)
    s.text(64,856,'Ink on pastel surfaces. White on ink for primary actions.',17,500)
    s.text(64,885,'No color-only status. Keep the palette intact; choose accessible foregrounds.',13)
    s.save('palette/palette-swatch-sheet.svg','palette')

def tokens():
    obj={'name':'In the Bank — proposed design system','version':'1.0.0-concept','source':{'conversationId':'6b0c7adf-45e0-83e8-bad0-a39e4f9da2d4','designMessageId':'30805afe-d299-4481-8e75-704b2af1e991','consolidatedMessageId':'78047b70-3771-48be-8631-d6232b1b192c','date':'2026-11-29'},'color':P,'typography':{'fontFamily':['Plus Jakarta Sans','system-ui','sans-serif'],'display':{'sizePx':[36,40],'weight':500,'tracking':'tight'},'pageTitle':{'sizePx':[28,32],'weight':500},'body':{'sizePx':[15,16],'weight':400},'caption':{'sizePx':[12,13]},'ingredientQuantity':{'weight':600,'fontVariantNumeric':'tabular-nums'}},'radius':{'cardPx':[28,32],'buttonPx':[20,24],'drawer':'rounded top corners','navigation':'floating rounded dock'},'spacingPx':[4,8,12,16,24,32],'layout':{'cookModeMobile':['38%','62%'],'cookModeTablet':['35%','65%'],'narrowScreen':'ingredient drawer fallback'},'status':{'notPrepared':{'surface':'background','icon':'cooking-pot','label':'Not prepared'},'ready':{'surface':'sea-glass','icon':'package-check','label':'Ready to use'},'partial':{'surface':'butter-yellow','icon':'package-minus','label':'Partially prepared'},'frozen':{'surface':'periwinkle','icon':'snowflake','label':'Frozen · thaw first','note':'Surface choice is a reconstruction decision; the source specifies icon/text only.'},'storageConcern':{'surface':'dusty-coral','icon':'clock-alert','label':'Check storage'}},'navigation':['Today','Plan','Cook','Shop','Bank'],'motion':{'reducedMotion':'respect prefers-reduced-motion','bankDay':'gentle tile reveal','completeStep':'subtle transition','copy':'checkmark + Copied','milestone':'optional celebration'},'reconstructionDecisions':{'displayTracking':'-0.04em','pageTracking':'-0.03em','defaultCardRadiusPx':32,'defaultButtonRadiusPx':24,'frozenSurface':'periwinkle','finalMosaicArtwork':'original geometric landscape; final artwork was unresolved in source'}}
    # Keep the imported concept illustrations on their original palette.
    obj['color'] = {**P, 'pistachio':'#C9DC9B', 'soft-apricot':'#F9D0AE'}
    (ROOT/'tokens/design-tokens.json').write_text(json.dumps(obj,indent=2)+'\n')
    css='/* Shared design tokens for the application and the original concept palette. */\n'
    css+="@font-face {\n  font-family: 'Plus Jakarta Sans';\n  src: url('../fonts/PlusJakartaSans-Variable.ttf') format('truetype');\n  font-style: normal;\n  font-weight: 200 800;\n  font-display: swap;\n}\n\n.itb-design-concept {\n"
    css+=''.join(f'  --itb-{k}: {v};\n' for k,v in obj['color'].items())
    css+='''  --itb-font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  --itb-display-size-min: 36px;
  --itb-display-size-max: 40px;
  --itb-display-weight: 500;
  --itb-page-title-size-min: 28px;
  --itb-page-title-size-max: 32px;
  --itb-body-size-min: 15px;
  --itb-body-size-max: 16px;
  --itb-caption-size-min: 12px;
  --itb-caption-size-max: 13px;
  --itb-quantity-weight: 600;
  --itb-quantity-numerals: tabular-nums;
  --itb-card-radius-min: 28px;
  --itb-card-radius-max: 32px;
  --itb-button-radius-min: 20px;
  --itb-button-radius-max: 24px;
  --itb-space-1: 4px;
  --itb-space-2: 8px;
  --itb-space-3: 12px;
  --itb-space-4: 16px;
  --itb-space-5: 24px;
  --itb-space-6: 32px;
  --itb-cook-ingredients-mobile: 38%;
  --itb-cook-instructions-mobile: 62%;
  --itb-cook-ingredients-tablet: 35%;
  --itb-cook-instructions-tablet: 65%;
  --itb-status-not-prepared: var(--itb-background);
  --itb-status-ready: var(--itb-sea-glass);
  --itb-status-partial: var(--itb-butter-yellow);
  --itb-status-storage-concern: var(--itb-dusty-coral);
  /* Reconstruction choices: the source leaves these exact values open. */
  --itb-status-frozen: var(--itb-periwinkle);
  --itb-display-tracking: -0.04em;
  --itb-card-radius: 32px;
  --itb-button-radius: 24px;
}
'''
    (ROOT/'tokens/design-tokens.css').write_text(css)

def gallery():
    cards=[]
    for a in assets:
        cards.append(f'<figure><a href="{a["file"]}"><img src="{a["file"]}" alt="{esc(a["title"])}" loading="lazy"></a><figcaption>{esc(a["title"])}<br><a href="{a["file"]}">SVG</a> · <a href="{a["file"].replace(".svg",".png")}">PNG @2×</a></figcaption></figure>')
    (ROOT/'index.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>In the Bank — Design kit</title><style>body{margin:0;background:#F5F4F9;color:#131313;font-family:system-ui,sans-serif}main{max-width:1400px;margin:auto;padding:32px}h1{font-weight:500;font-size:36px;letter-spacing:-1.2px}p{max-width:800px;line-height:1.6}a{color:inherit}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:28px}figure{margin:0}img{width:100%;height:560px;object-fit:contain;object-position:top;background:#FFFFFF;border-radius:28px}figcaption{font-size:13px;line-height:1.7;margin:12px 0 24px}.note{padding:20px;background:#EEDBD1;border-radius:24px}</style><main><h1>Good things add up, day by day.</h1><p>In the Bank · reconstructed mobile concepts · November 29, 2026. Static visual assets with synthetic data. Open each editable SVG or its crisp 2× PNG.</p><p class="note">This kit includes a third-party inspiration image in <strong>private-reference/</strong>. Keep that folder private; do not commit or publish it without permission. It is deliberately excluded from this gallery.</p><p><a href="README.md">Read the design notes</a> · <a href="tokens/design-tokens.css">CSS tokens</a> · <a href="tokens/design-tokens.json">JSON tokens</a></p><div class="grid">'''+''.join(cards)+'</div></main></html>')

if __name__=='__main__':
    today();cook(main=True);drawer()
    for k in STATES:cook(k)
    inventory();batch();progress();progress(True);progress(concept='vault');progress(concept='journey');statesheet();palette();tokens();gallery()
    (ROOT/'verification/assets.json').write_text(json.dumps(assets,indent=2)+'\n')
    print(f'Generated {len(assets)} SVG assets with embedded Plus Jakarta Sans.')
