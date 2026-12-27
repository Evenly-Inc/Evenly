# Makes sound.wav for "Crisisoverleg", with the instruments of ../ken-jij-hem/sound.py. All our own.
src=open('../ken-jij-hem/sound.py').read();exec(src[:src.index('\ngroove(0')].replace('D=32','D=37.5'))
def koper(m,d=.5,zak=0):                                                       # horn
    t=tt(d);fr=f(m)*2**(-zak*t/d/12)*(1+.006*np.sin(2*np.pi*5.5*t)*(t>.15));p=2*np.pi*np.cumsum(fr)/R
    return sum(np.sin(k*p)/k**1.3 for k in range(1,7))*np.minimum(1,np.minimum(t*40,(d-t)*14))
def spanning(a,b):                                                             # creeping bass and clock
    k=0;t=a
    while t<b-.05:
        if k%2==0:put(mus,t,bass([36,36,39,38][(k//2)%4],.4),.32)
        put(mus,t,tick(1500 if k%2 else 1900),.10);k+=1;t=a+k*.3
put(fx,.15,blip(1100,260,.9),.10);spanning(0,6.4);spanning(9.75,10.4)
for x in(1.15,3.4,6.85-1.6,7.55,12.05,13.78,14.75,16.48,17.45,19.48,20.28,22.85,25.5):put(fx,x,blip(500,900,.1),.24)
put(fx,5.25,koper(43,.9),.16);put(fx,5.25,koper(49,.9),.12)                    # Erger.
put(fx,6.78,tick(900),.3);put(fx,6.78,blip(200,1400,.12),.12)                  # screen on
for i,(m,d) in enumerate([(55,.22),(55,.22),(51,1.3)]):put(fx,7.5+i*.26,koper(m,d),.17);put(fx,7.5+i*.26,koper(m-6,d),.12)
put(fx,10.45,blip(1300,350,.33),.16);put(fx,10.79,blip(260,720,.13),.5);put(fx,10.83,kick(),.35)  # cookie, plop
t=12.0;k=0                                                                     # panic: fast pizzicato
while t<19.0:
    put(mus,t,marimba([60,63,67,63,61,64,68,64][k%8]+(12 if k%16>7 else 0),.25),.24)
    if k%2==0:put(mus,t,kick(),.3);put(mus,t,bass(36 if k%8<4 else 37,.2),.25)
    k+=1;t=12+k*.155
for i in range(3):                                                             # cricket in the silence
    for j in range(4):
        q=tt(.035);put(fx,25.02+i*.17+j*.05,np.sin(2*np.pi*4300*q)*np.sin(np.pi*q/.035),.07)
put(fx,27.65,kick(),.9);put(fx,27.67,rng.standard_normal(int(.12*R))*np.exp(-tt(.12)*40),.15)     # door
for i,(m,z) in enumerate([(58,0),(57,0),(56,0),(55,2)]):put(fx,27.95+i*.33,koper(m,.3 if i<3 else .7,z),.13)
q=tt(2.6);reg=np.convolve(rng.standard_normal(len(q)),np.ones(6)/6,'same');put(fx,27.6,reg*np.minimum(1,np.minimum(q*5,(2.6-q)*3)),.035)
put(fx,29.35,buzz(.6),.10)
for i,m in enumerate([72,76,79,84]):put(fx,30.2+i*.07,bell(m),.14)
groove(30.25,33.1)
put(fx,33.55,kick(),.5);put(fx,33.55,bass(36,1.5),.3)
for i,m in enumerate([60,64,67,72,76]):put(fx,33.55+i*.05,bell(m,2.4),.13)
for i,m in enumerate([76,79,84]):put(fx,34.15+i*.55,bell(m,1.8),.13)
put(fx,20.25,koper(46,.5),.13);put(fx,20.25,koper(52,.5),.10)                    # how then?!
put(fx,22.5,blip(400,900,.2),.2)
for i in range(2):put(fx,22.85+i*.12,bell(79+5*i,.9),.10)
put(fx,25.45,koper(41,1.1),.13);put(fx,26.95,blip(900,240,.35),.25)
y=(mus+fx)[:N]                                                                 # the times above are without the fist
mus=np.zeros(5*R);fx=np.zeros(5*R)                                             # fist on the table, 2 seconds in between at 12.0
put(fx,.28,kick(),1.0);put(fx,.28,rng.standard_normal(int(.08*R))*np.exp(-tt(.08)*60),.25);put(fx,.34,koper(43,.5),.15);put(fx,.34,koper(49,.5),.11);spanning(.8,2)
x=np.concatenate([y[:12*R],(mus+fx)[:2*R],y[12*R:int(19.7*R)],np.zeros(int(.2*R)),y[int(19.7*R):]]);x[-int(.5*R):]*=np.linspace(1,0,int(.5*R));x=np.tanh(x*1.5);x*=.8/np.abs(x).max()
w=wave.open('sound.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes(np.repeat((x*32767).astype('<i2'),2).tobytes());w.close();print('rms',np.sqrt((x**2).mean()))
