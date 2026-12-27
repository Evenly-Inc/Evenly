# Makes sound.wav: our own tune and sounds, nothing from others.
import numpy as np,wave
R=48000;D=32;N=int(R*D);mus=np.zeros(N+R*3);fx=np.zeros(N+R*3);rng=np.random.default_rng(4)
def put(b,t,x,g=1):
    i=int(t*R)
    if i<len(b): x=x[:len(b)-i];b[i:i+len(x)]+=x*g
tt=lambda d:np.arange(int(d*R))/R
f=lambda m:440*2**((m-69)/12)
def marimba(m,d=.5):t=tt(d);return (np.sin(2*np.pi*f(m)*t)+.35*np.sin(2*np.pi*f(m)*4*t)*np.exp(-t*30))*np.exp(-t*8)*np.minimum(1,t*400)
def bass(m,d=.42):t=tt(d);return (np.sin(2*np.pi*f(m)*t)+.25*np.sin(4*np.pi*f(m)*t))*np.exp(-t*4)*np.minimum(1,t*200)*np.minimum(1,(d-t)*60)
def kick():t=tt(.2);return np.sin(2*np.pi*(50*t+12*(1-np.exp(-t*30))/3))*np.exp(-t*18)
def shake():t=tt(.06);return np.diff(rng.standard_normal(len(t)+1))*np.exp(-t*70)
def blip(a,b,d=.13):t=tt(d);fr=a+(b-a)*t/d;return np.sin(2*np.pi*np.cumsum(fr)/R)*np.sin(np.pi*t/d)**.6
def buzz(d=.6):t=tt(d);return np.sign(np.sin(2*np.pi*78*t))*.5*(np.sin(2*np.pi*155*t)+1)*np.minimum(1,np.minimum(t*60,(d-t)*60))*(np.sin(2*np.pi*1.7*t*2)>-.6)
def tick(h=2200):t=tt(.035);return np.sin(2*np.pi*h*t)*np.exp(-t*160)
def bell(m,d=1.6):t=tt(d);return (np.sin(2*np.pi*f(m)*t)+.4*np.sin(2*np.pi*f(m)*2.01*t)+.2*np.sin(2*np.pi*f(m)*3*t))*np.exp(-t*3.2)*np.minimum(1,t*500)
B=60/116
def groove(a,b,full=1):
    ch=[(48,[60,64,67,72]),(45,[57,60,64,69]),(41,[60,65,69,72]),(43,[59,62,67,71])];pat=[0,2,1,3,2,1,3,2];k=0;t=a
    while t<b-.05:
        c=ch[(k//8)%4];put(mus,t,marimba(c[1][pat[k%8]]+12),.16)
        if full:
            if k%2==0:put(mus,t,kick(),.33)
            if k%8 in(0,3,6):put(mus,t,bass(c[0]),.3)
            put(mus,t+(B/12 if k%2 else 0),shake(),.022)
        k+=1;t=a+k*B/2
groove(0,1.25,0);groove(3.0,8.7);groove(9.25,10.4,0);groove(10.9,14.7);groove(16.8,22.7);groove(23.65,27.3);groove(28.1,28.9,0)
for i in range(5):put(fx,14.8+i*.4,tick(1500 if i%2 else 2000),.28)          # suspense
put(fx,1.25,buzz(.65),.10)
for i in range(7):put(fx,1.95+i*.07,blip(600+i*90,900+i*110,.09),.12)
for i,m in enumerate([72,76,79,84]):put(fx,3.35+i*.07,bell(m),.13)
put(fx,5.88,blip(500,1100,.16),.25);put(fx,9.28,blip(420,760,.2),.22)
t=tt(.05);sh=rng.standard_normal(len(t))*np.exp(-t*90);put(fx,10.42,sh,.22);put(fx,10.51,sh,.3)
for x in(10.9,11.45,22.0):put(fx,x,blip(500,1000,.1),.28)
for x in(12.55,13.75,18.2,19.25,23.65):put(fx,x,blip(950,700,.1),.28)
for i,m in enumerate([67,72,76,79]):put(fx,16.8+i*.045,bell(m,1.1),.14)
for i in range(16):put(fx,20.75+i/16+rng.uniform(0,.02),tick(2600+rng.uniform(-300,300)),.13)
for i in range(3):put(fx,22.85+i*.25,tick(1700),.25)                              # Bas types
for x in(25.75,25.95,26.15,26.35):put(fx,x,tick(700),.2)                         # eating
t=tt(.4);fr=520+260*np.sin(np.pi*t/.4);put(fx,26.85,np.sin(2*np.pi*np.cumsum(fr*(1+.02*np.sign(np.sin(2*np.pi*28*t))))/R)*np.sin(np.pi*t/.4),.26)  # cat
put(fx,27.35,blip(1200,300,.25),.3);put(fx,27.85,blip(300,620,.2),.28)
for i,m in enumerate([60,64,67,72,76]):put(fx,29.35+i*.05,bell(m,2.4),.13)
put(fx,29.35,kick(),.5);put(fx,29.35,bass(36,1.5),.3)
for i,m in enumerate([79,84]):put(fx,30.05+i*.16,bell(m,1.8),.12)
x=(mus+fx)[:N];x[-int(.5*R):]*=np.linspace(1,0,int(.5*R));x=np.tanh(x*1.5);x*=.8/np.abs(x).max()
w=wave.open('sound.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes(np.repeat((x*32767).astype('<i2'),2).tobytes());w.close();print('rms',np.sqrt((x**2).mean()))
