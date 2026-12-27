import numpy as np,json,sys,subprocess,wave
SR=44100;f=sys.argv[1];D=json.load(open(f'{f}.json'));dur=D['dur'];N=int(SR*(dur+.05));L=np.zeros(N+SR*6);R=np.zeros(N+SR*6);rg=np.random.default_rng(7)
def add(t,x,g=1,p=0):
    i=int(t*SR)
    if i<0 or i>=N:return
    x=x[:len(L)-i];L[i:i+len(x)]+=x*g*np.cos((p+1)*np.pi/4)*1.2;R[i:i+len(x)]+=x*g*np.sin((p+1)*np.pi/4)*1.2
T=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
def env(t,a,r):return np.minimum(1,t/a)*np.exp(-t/r)
def lp(x,fc):
    X=np.fft.rfft(x);fr=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(fr/fc)**4)**.5,len(x))
def bp(x,a,b):
    X=np.fft.rfft(x);fr=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X*np.exp(-((np.log(fr+1)-np.log((a*b)**.5))/np.log(b/a))**2*2),len(x))
noise=lambda d:rg.standard_normal(int(d*SR))
C={}
def memo(fn):
    def g(*a):
        k=(fn.__name__,)+a
        if k not in C:C[k]=fn(*a)
        return C[k]
    return g
@memo
def pluck(m,d=.9):
    t=T(d);h=hz(m);return sum(np.sin(2*np.pi*h*n*t+n)*np.exp(-t*(4+n*2.6))/n**1.25 for n in range(1,9))*np.minimum(1,t/.003)*.5
@memo
def mar(m,d=.7):
    t=T(d);h=hz(m);return (np.sin(2*np.pi*h*t)*np.exp(-t*7)+.35*np.sin(2*np.pi*h*4*t)*np.exp(-t*22))*np.minimum(1,t/.002)*.6
@memo
def bass(m,d=.45):
    t=T(d);h=hz(m);return (np.sin(2*np.pi*h*t)+.35*np.sin(4*np.pi*h*t)+.12*np.sin(6*np.pi*h*t))*np.minimum(1,t/.006)*np.exp(-t*4.5)*.75
@memo
def cel(m,d=1.6):
    t=T(d);h=hz(m);return (np.sin(2*np.pi*h*t)*np.exp(-t*3)+.5*np.sin(2*np.pi*h*3.01*t)*np.exp(-t*7)+.2*np.sin(2*np.pi*h*6.2*t)*np.exp(-t*16))*np.minimum(1,t/.002)*.42
@memo
def pno(m,d=2.2):
    t=T(d);h=hz(m);return sum(np.sin(2*np.pi*h*n*t*(1+.0002*n*n))*np.exp(-t*(1.5+n*.9))/n**1.6 for n in range(1,8))*np.minimum(1,t/.006)*.5
@memo
def acc(m,d):
    t=T(d);h=hz(m);x=sum(np.sin(2*np.pi*h*k*n*t)/n for k in(1,1.006,2.003) for n in range(1,9));return lp(x,2600)*np.minimum(1,t/.02)*np.minimum(1,(d-t)/.05)*.13
@memo
def brass(m,d):
    t=T(d);h=hz(m);x=sum(np.sin(2*np.pi*h*n*t+.3*np.sin(2*np.pi*5*t))/n for n in range(1,12));return lp(x,2200)*np.minimum(1,t/.025)*np.minimum(1,(d-t)/.06)*.22
@memo
def ther(m,d,m2=None):
    t=T(d);h=hz(m+((m2 or m)-m)*(t/d)**1.5);ph=2*np.pi*np.cumsum(h*(1+.012*np.sin(2*np.pi*5.6*t)))/SR;return (np.sin(ph)+.2*np.sin(2*ph))*np.minimum(1,t/.12)*np.minimum(1,(d-t)/.18)*.3
@memo
def shk(d=.06,a=5000,b=12000):return bp(noise(d+.02),a,b)*np.exp(-T(d+.02)*50)*.8
@memo
def kick():
    t=T(.3);return np.sin(2*np.pi*(48*t+9*(1-np.exp(-t*28))))*np.exp(-t*11)*.95
@memo
def snr():
    t=T(.2);return (bp(noise(.2),900,7000)*np.exp(-t*22)*1.2+np.sin(2*np.pi*190*t)*np.exp(-t*28)*.4)
@memo
def tom(m):
    t=T(.4);return np.sin(2*np.pi*(hz(m)*t+5*(1-np.exp(-t*20))))*np.exp(-t*8)*.8
def glide(a,b,d,ex=1):
    t=T(d);h=a*(b/a)**((t/d)**ex);return np.sin(2*np.pi*np.cumsum(h)/SR)
CH={'C':(48,[60,64,67]),'Am':(45,[57,60,64]),'F':(41,[57,60,65]),'G':(43,[59,62,67]),'Dm':(50,[57,62,65]),'Em':(40,[59,64,67]),'E':(40,[56,59,64]),'A':(45,[57,61,64]),'D':(50,[57,62,66]),'Fm':(41,[56,60,65]),'Ab':(44,[56,60,63]),'Cm':(48,[60,63,67]),'Bb':(46,[58,62,65]),'Eb':(51,[58,63,67])}
# ---- original little pieces -------------------------------------------------
def play(style,a,b):
    def ev(bpm,prog,per,fn,swing=0):
        s=60/bpm;i=0
        while True:
            t=a+(i//2*2+(i%2)*(1+swing))*s/2 if swing else a+i*s/2
            if t>=b-.05:break
            fn(i,t,CH[prog[(i//per)%len(prog)]],s);i+=1
    mel={'swing':[76,0,79,76,0,72,74,0,76,0,72,69,0,71,72,0, 77,0,81,77,0,74,76,0,79,77,76,74,0,71,72,0],'warm':[67,0,0,72,0,74,76,0,0,74,72,0,69,0,72,0,74,0,0,72,0,69,67,0,0,64,67,0,0,0,0,0]}
    if style=='swing':
        def fn(i,t,c,s):
            if i%4==0:add(t,bass(c[0]),.5)
            if i%4==2:add(t,bass(c[0]+7),.38);[add(t+.008*k,pluck(n),.2,-.3) for k,n in enumerate(c[1])]
            if i%2:add(t,shk(),.1,.4)
            m=mel['swing'][i%32]
            if m:add(t,mar(m),.34,.25)
        ev(126,['C','Am','F','G'],8,fn,.22)
    if style in('tense','tenser'):
        def fn(i,t,c,s):
            add(t,mar(60 if i%2 else 72,.12),.07,.3)
            if i%4==0:add(t,bass(c[0]),.5)
            if i%8 in(3,6):add(t,pluck(c[1][(i//3)%3]-12),.3,-.3)
            if i%8==6:add(t,pluck(c[1][0]+1-12),.16,.2)
            if style=='tenser':
                if i%4==0:add(t,kick(),.4)
                if i%2:add(t,shk(),.14,.4)
        ev(150 if style=='tenser' else 108,['Cm','Cm','Ab','G'],8,fn)
    if style=='warm':
        def fn(i,t,c,s):
            n=c[1];add(t,pluck([n[0]-12,n[1],n[2],n[1],n[0],n[2],n[1],n[2]][i%8],1.4),.27,-.2+.4*(i%2))
            if i%8==0:add(t,bass(c[0],1.0),.4)
            m=mel['warm'][i%32]
            if m:add(t,cel(m+12),.17,.2)
        ev(104,['C','F','Am','G'],8,fn)
    if style in('polka','polkam'):
        P=['C','G','F','C','Am','Dm','G','C'] if style=='polka' else ['Am','E','Am','Dm','Am','E','Am','E']
        M=[79,76,72,76,79,0,84,0,83,81,79,77,74,0,0,0,81,77,72,77,81,0,84,0,79,76,79,76,72,0,0,0] if style=='polka' else [76,72,69,72,76,0,81,0,80,76,71,76,80,0,0,0,76,72,69,72,76,0,81,0,77,74,69,74,77,0,0,0]
        def fn(i,t,c,s):
            if i%4==0:add(t,bass(c[0]),.6);add(t,kick(),.25)
            if i%2==1 or i%4==2:[add(t,acc(n,.11),.32,-.35) for n in c[1]] if i%2==0 or i%4==3 else None
            if i%4==2:add(t,bass(c[0]+7-(12 if c[0]>47 else 0)),.5);add(t,snr(),.1)
            m=M[i%32]
            if m:add(t,acc(m,s*.46),.75,.3)
        ev(152,P,8,fn)
    if style=='waltz':
        def fn(i,t,c,s):
            if i%6==0:add(t,bass(c[0],.8),.5)
            if i%6 in(2,4):[add(t,acc(n,.16),.24,-.3) for n in c[1]]
            m=[76,0,0,74,72,0,71,0,0,72,74,0][i%12]
            if m:add(t,acc(m,.3),.5,.3)
        ev(150,['C','G'],6,fn)
    if style=='bossa':
        def fn(i,t,c,s):
            if i%8 in(0,3,4,7):add(t,bass(c[0] if i%8 in(0,7) else c[0]+7),.42)
            if i%16 in(0,3,6,10,13):[add(t,pluck(n+12,.5),.13,-.3) for n in c[1]];add(t,mar(96,.05),.1,.4)
            add(t,shk(.04),.05 if i%2 else .1,.5)
            m=[0,0,79,0,76,0,0,74,0,72,0,0,71,0,0,0][i%16]
            if m:add(t,mar(m,.9),.25,.2)
        ev(132,['Dm','G','C','Am'],8,fn)
    if style in('spooky','spookmaj'):
        P=['Am','F','Dm','E'] if style=='spooky' else ['C','F','G','C']
        M=[76,0,81,0,80,81,77,0,76,0,72,0,74,0,77,0,76,74,71,0,68,0,71,0] if style=='spooky' else [76,0,79,0,84,83,81,0,77,0,81,0,79,0,77,0,74,71,72,0,76,0,79,0]
        def fn(i,t,c,s):
            if i%6==0:add(t,bass(c[0],.7),.48)
            if i%6 in(2,4):[add(t,pluck(n,.4),.16,-.3) for n in c[1]]
            if M[i%24]:add(t,cel(M[i%24]+(0 if style=='spooky' else 0)),.38,.25)
            if i%24==0 and style=='spooky':add(t+.1,ther(69,2.4,76),.14,-.4)
        ev(168,P,6,fn)
    if style=='tender':
        def fn(i,t,c,s):
            if i%8==0:add(t,pno(c[0]),.4)
            add(t,pno([c[1][0],c[1][1],c[1][2],c[1][1]+12][i%4],1.4),.16,-.2+.1*(i%4))
            m=[76,0,0,0,74,0,72,0,72,0,0,0,69,0,0,0,69,0,72,0,77,0,76,0,74,0,0,0,0,0,0,0][i%32]
            if m:add(t,pno(m),.36,.2)
        ev(92,['Am','F','Dm','G'],8,fn)
    if style=='sport':
        n=[0]
        def fn(i,t,c,s):
            if i%4==0:add(t,kick(),.8)
            if i%4==2:add(t,snr(),.35)
            if i%2:add(t,shk(),.16,.4)
            if i%8 in(6,7):add(t,tom(45+(i%2)*5),.35,-.3)
            add(t,bass(c[0] if i%2==0 else c[0]+12,.2),.4)
            m=[72,0,72,75,0,79,0,0,77,0,75,77,0,0,0,0,72,0,72,75,0,79,0,84,82,0,79,0,0,0,0,0][i%32]
            if m:add(t,brass(m,s*.42),.5,.2);add(t,brass(m-12,s*.42),.3,-.2)
        ev(152,['Cm','Ab','Bb','Cm'],8,fn)
    if style=='tropic':
        def fn(i,t,c,s):
            if i%8 in(0,2,3,5,6):[add(t+.012*k,pluck(n+12,.35),.15,-.3) for k,n in enumerate(c[1])]
            if i%8 in(0,3,6):add(t,bass(c[0]),.42)
            m=[79,0,0,76,0,0,79,81,0,79,0,76,0,72,0,0][i%16]
            if m:add(t,mar(m+0,.8),.34,.3)
            add(t,shk(.04),.07,.5)
        ev(136,['C','F','G','C'],8,fn)
PLAN={'vis':[('swing',0,7.9),('swing',13.6,24.2),('swing',25.0,30.35)],
'vergadering':[('tense',0,6.15),('tense',8.3,10.6),('tenser',12.6,17.5),('warm',17.6,23.55),('tense',23.6,26.6)],
'riet':[('swing',0,3.85),('polka',6.4,12.5),('waltz',12.6,15.85),('polkam',17.8,21.95),('bossa',23.4,27.85),('polka',28.1,30.95)],
'spook':[('spooky',0,14.2),('spooky',15.0,17.6),('spooky',18.2,20.85),('tender',25.9,30.5),('spookmaj',30.7,35.35)],
'duim':[('sport',0,9.35),('swing',13.0,17.0),('sport',20.55,22.35),('tropic',22.4,25.85),('warm',26.0,33.55)]}
for s,a,b in PLAN[f]:play(s,a,b)
ML,MR=L.copy(),R.copy();L[:]=0;R[:]=0
# ---- effects ------------------------------------------------------------------
def talk(t,v,n,s):
    n=int(np.clip(round(n/2.6),1,11));q=s.strip()[-1:];x=0
    for i in range(n):
        up=(1.25 if q=='?' and i==n-1 else .9 if q=='.' and i==n-1 else 1);h=v*(1+.16*np.sin(i*2.4+v)+.05*rg.standard_normal())*up;d=.062;tt=T(d+.02)
        w=sum(np.sin(2*np.pi*h*k*tt)*np.exp(-((h*k-(700+300*(i%3)))/650)**2)+.25*np.sin(2*np.pi*h*k*tt)/k for k in range(1,14));add(t+x,w*np.sin(np.pi*np.minimum(1,tt/(d+.02)))**.7,.17);x+=.078
def fx(e):
    t,n,p=e['t'],e['n'],e.get('p',0)
    if n=='talk':talk(t,e['v'],e['n2'],e.get('k','.'))
    elif n=='pluk':add(t,mar(84),.3);add(t+.08,mar(88),.3)
    elif n in('pop','pop0'):add(t,glide(300+80*p,900+120*p,.09)*np.exp(-T(.09)*22),.5)
    elif n in('swish','swish2'):x=bp(noise(.24),700 if n=='swish2' else 500,3800);add(t,x*np.sin(np.pi*T(.24)/.24)**2,.75 if n=='swish' else .6,-.3)
    elif n in('whoosh','zoom'):d=.6;x=bp(noise(d),250,2200);add(t,x*np.sin(np.pi*T(d)/d)**2,.6)
    elif n=='buzz':
        for k in(0,.2):add(t+k,np.sign(np.sin(2*np.pi*150*T(.15)))*.5*np.minimum(1,(.15-T(.15))/.02)*lp(np.ones(int(.15*SR)),50),.35);
    elif n=='buzzlow':add(t,lp(np.sign(np.sin(2*np.pi*105*T(.3))),500)*np.minimum(1,(.3-T(.3))/.04),.3)
    elif n=='ding':add(t,cel(84),.5);add(t+.1,cel(88),.5)
    elif n=='ding2':[add(t+.09*i,cel(m),.45) for i,m in enumerate((79,84,88))]
    elif n=='hit':add(t,kick(),.8);add(t,brass(48,.35),.5)
    elif n=='horn':add(t,brass(34,1.4),.85);add(t,brass(41,1.4),.55);add(t,brass(34.1,1.4),.45);[add(t+.4+i*.22,glide(400,900+i*90,.07)*np.exp(-T(.07)*20),.18) for i in range(8)]
    elif n=='scan':[add(t+i*.16,np.sin(2*np.pi*(1150 if i%2 else 1450)*T(.05))*np.hanning(int(.05*SR)),.22) for i in range(6)]
    elif n=='send':add(t,glide(500,1000,.1)*np.hanning(int(.1*SR)),.5)
    elif n=='recv':add(t,mar(79),.5);add(t+.06,mar(84),.4)
    elif n=='notif':add(t,cel(86+p),.5);add(t+.07,cel(81+p),.45);add(t,lp(np.sign(np.sin(2*np.pi*120*T(.18))),700),.14)
    elif n=='fall':add(t,glide(900,160,1.35)*np.minimum(1,(1.35-T(1.35))/.1)*(.7+.3*np.sin(2*np.pi*7*T(1.35))),.26)
    elif n=='fall2':add(t,glide(1300,220,.42)*np.minimum(1,T(.42)/.02),.35)
    elif n=='thud':add(t,kick(),1.3);add(t,lp(noise(.25),260)*np.exp(-T(.25)*16),2.2)
    elif n=='thunder':add(t,lp(noise(2.0),420)*np.exp(-T(2.0)*2.0)*np.minimum(1,T(2.0)/.01),2.6);[add(t,brass(m,1.0),.8) for m in(36,42,48,51)]
    elif n=='laugh':
        for v,o in((150,0),(230,.07),(330,.13)):
            for i in range(11):
                h=v*(1.25-.03*i);tt=T(.1);w=sum(np.sin(2*np.pi*h*k*tt)*np.exp(-((h*k-900)/600)**2) for k in range(1,12));add(t+o+i*.185,(w+.25*bp(noise(.1),900,3000))*np.hanning(len(tt)),.2,(v-230)/200)
    elif n=='sting':add(t,brass(44,.22),.8);add(t+.0,brass(50,.22),.6);add(t+.28,brass(43,.8),.9);add(t+.28,brass(49,.8),.6)
    elif n=='hiss':add(t,bp(noise(3),3000,9000)*np.minimum(1,T(3)/.05)*np.exp(-T(3)*1.2),.35)
    elif n=='poof':add(t,bp(noise(.4),300,2500)*np.exp(-T(.4)*11),1.1);add(t,glide(700,130,.25)*np.exp(-T(.25)*9),.45)
    elif n=='poof2':add(t,bp(noise(.3),400,3500)*np.exp(-T(.3)*12),.7);add(t,glide(180,800,.18)*np.exp(-T(.18)*7),.4)
    elif n=='boo':add(t,ther(64,1.0,69),.7)
    elif n=='cheer':d=2.8;x=bp(noise(d),600,2600)*(.8+.2*np.sin(2*np.pi*3.1*T(d)))*np.minimum(1,T(d)/.25)*np.minimum(1,(d-T(d))/1.2);add(t,x,.6);[add(t+rg.random()*1.6,glide(700+300*rg.random(),1500+500*rg.random(),.3)*np.hanning(int(.3*SR)),.07,rg.random()*2-1) for _ in range(9)]
    elif n=='whistle':tt=T(.45);add(t,np.sin(2*np.pi*2500*tt+6*np.sin(2*np.pi*38*tt))*np.minimum(1,tt/.02)*np.minimum(1,(.45-tt)/.05),.22)
    elif n=='sadtune':[add(t+i*.42,brass(m,.4 if i<3 else 1.1),.6) for i,m in enumerate((58,57,56,55))]
    elif n=='like':[add(t+i*.07,cel(m),.5) for i,m in enumerate((76,79,84,88))];add(t,glide(300,900,.1)*np.exp(-T(.1)*20),.5)
    elif n=='waves':d=3.4;add(t,bp(noise(d),300,2600)*(.5+.5*np.sin(2*np.pi*.45*T(d)-1.2))*np.minimum(1,(d-T(d))/.4),.35)
    elif n=='gull':
        for i in range(3):add(t+i*.24,(glide(1500,1050,.2)+.5*glide(3000,2100,.2))*np.hanning(int(.2*SR)),.14,.5)
    elif n=='chord':[add(t+.0,pluck(m,1.6),.4) for m in(48,60,64,67)];[add(t+.35+i*.11,cel(m),.5) for i,m in enumerate((79,84,88,91))];add(t+.02,kick(),.6);[add(t+.8,pno(m,2.4),.2) for m in(60,67,76)]
    else:print('no sound for',n)
for e in D['ev']:fx(e)
# music steps back a little while someone talks
g=np.ones(len(L))
for e in D['ev']:
    if e['n']=='talk':
        i=int(e['t']*SR);j=i+int(SR*(.25+.03*e['n2']));g[i:j]=.55
k=int(.05*SR);g=np.convolve(g,np.ones(k)/k,'same');L+=ML*g*.95;R+=MR*g*.95
L,R=L[:N],R[:N];fo=int(.25*SR);w=np.ones(N);w[-fo:]=np.linspace(1,0,fo);x=np.stack([L*w,R*w],1);x=np.tanh(x*.8/np.percentile(abs(x),99.8));x=x*.9/abs(x).max()
with wave.open(f'{f}.wav','wb') as h:h.setnchannels(2);h.setsampwidth(2);h.setframerate(SR);h.writeframes((x*32767).astype('<i2').tobytes())
