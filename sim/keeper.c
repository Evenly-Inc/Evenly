// When does a group need a computer that stays on (keeper.js), and when are the phones enough?
// Follows every chat message for some weeks: phones open and close, meet, and hold messages for each other as in core/.
//   gcc -O3 -march=native -fopenmp sim/keeper.c -o /tmp/keeper -lm && /tmp/keeper 0.3 700 1   (share of phones that cannot meet directly, messages held, only this kind of use: 0, 1 or 2)
// "Arrives" means: it is there the first time the receiver opens the app after it was sent, or within that visit.
// What is assumed, not measured: how often people open the app, when, and that 30% of phones cannot meet each other directly.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define STEP 2        // steps a minute
#define DAY (1440*STEP)
#define DAYS 24
#define WARM 5
static int MIX=1;     // 1: every full phone keeps its own random choice, as in the app. 0: a full phone takes nothing new, as it was in 0.2
static int HOLD=700;  // messages of others on a phone, CAP.m in core/sync.js; a keeper holds five times as many
#define TTL (14*DAY)
typedef struct{uint64_t s;}Rng;
static inline uint64_t nx(Rng*r){uint64_t z=(r->s+=0x9E3779B97F4A7C15ull);z=(z^(z>>30))*0xBF58476D1CE4E5B9ull;z=(z^(z>>27))*0x94D049BB133111EBull;return z^(z>>31);}
static inline double u(Rng*r){return(nx(r)>>11)*0x1p-53;}
static double gauss(Rng*r){return sqrt(-2*log(u(r)+1e-300))*cos(6.283185307*u(r));}
static int pois(Rng*r,double l){double p=1,L=exp(-l);int k=0;do{k++;p*=u(r);}while(p>L);return k-1;}
// Share of visits per hour of the day: little at night, most in the evening.
static const double HOUR[24]={1.5,.6,.3,.2,.2,.5,1.5,3.5,4.5,4,4,4.2,5,4.5,4,4.2,4.8,5.5,6,7,8,8.5,7.5,4.5};
typedef struct{double visits,minutes,stay;}Use; // visits a day, minutes each, share of phones that stay connected in the background
typedef struct{double ok,day,lost,online;}Out;
typedef struct{int from,to,t,got,due;}Msg;
typedef struct{uint32_t h;int x;}Pick;static int cmpk(const void*a,const void*b){uint32_t p=((Pick*)a)->h,q=((Pick*)b)->h;return(p>q)-(p<q);}
static inline uint32_t draw(int i,int x){uint64_t z=((uint64_t)i<<32|(uint32_t)x)*0x9E3779B97F4A7C15ull;z=(z^(z>>29))*0xBF58476D1CE4E5B9ull;return z>>32;}
static Out run(int N,Use use,int keeper,double nat,uint64_t seed){
  Rng r={seed};int T=DAYS*DAY,P=N+1;uint8_t*hard=calloc(P,1);double*act=malloc(8*P);
  // one bit per step and phone: is it on?
  uint8_t*on=calloc((size_t)N*T,1);double tot=0;
  for(int i=0;i<N;i++){hard[i]=u(&r)<nat;act[i]=exp(.8*gauss(&r)-.32);int st=u(&r)<use.stay;
    if(st){ // connected all day, except when there is no reception or the phone is off
      int t=0;while(t<T){int a=(int)(-log(u(&r)+1e-12)*11*60*STEP),b=(int)(-log(u(&r)+1e-12)*60*STEP);for(int k=0;k<a&&t<T;k++)on[(size_t)i*T+t++]|=1;t+=b;}}
    for(int d=0;d<DAYS;d++){int k=pois(&r,use.visits*act[i]);for(int q=0;q<k;q++){double x=u(&r)*94.5;int h=0;while(h<23&&x>HOUR[h]){x-=HOUR[h];h++;}int t=d*DAY+h*60*STEP+(int)(u(&r)*60*STEP),l=1+(int)(-log(u(&r)+1e-12)*use.minutes*STEP);for(int j=0;j<l&&t+j<T;j++)on[(size_t)i*T+t+j]|=2;}}}
  // everyone has up to 8 friends to write with; 6 messages a day on average
  int cap=N*DAYS*20+100,M=0;Msg*m=malloc(sizeof(Msg)*cap);
  for(int i=0;i<N;i++){int fr[8],F=N-1<8?N-1:8;for(int k=0;k<F;k++){int j;do j=u(&r)*N;while(j==i);fr[k]=j;}
    for(int t=0;t<T;t++)if((on[(size_t)i*T+t]&2)&&u(&r)<6/(use.visits*use.minutes*STEP+1)&&M<cap){Msg x={i,fr[(int)(u(&r)*F)],t,-1,-1};m[M++]=x;}}
  // sort by time
  int*cnt=calloc(T+1,4),*ord=malloc(4*M+4);for(int k=0;k<M;k++)cnt[m[k].t+1]++;for(int t=0;t<T;t++)cnt[t+1]+=cnt[t];for(int k=0;k<M;k++)ord[cnt[m[k].t]++]=k;Msg*s=malloc(sizeof(Msg)*(M+1));for(int k=0;k<M;k++)s[k]=m[ord[k]];memcpy(m,s,sizeof(Msg)*M);
  int**h=malloc(8*P),*n=calloc(P,4),*room=malloc(4*P);for(int i=0;i<P;i++){room[i]=i==N?HOLD*5:HOLD;h[i]=malloc(4*room[i]);}
  int**own=calloc(P,8),*on_=calloc(P,4),*oc=calloc(P,4); // what I wrote myself is offered again until it has arrived
  int*mark=calloc(M+1,4),*pool=malloc(4*(M+1)),*up=malloc(4*P),*pend=malloc(4*(M+1));int np=0,next=0,stamp=0;Pick*pk=malloc(sizeof(Pick)*(2*M+2));
  int*last=calloc(N,4);
  for(int t=0;t<T;t++){int U=0,easy=0;
    for(int i=0;i<N;i++)if(on[(size_t)i*T+t]){up[U++]=i;easy|=!hard[i];if(t>WARM*DAY)tot++;}
    while(next<M&&m[next].t==t){int i=m[next].from;if(on_[i]==oc[i]){oc[i]=oc[i]*2+16;own[i]=realloc(own[i],4*oc[i]);}own[i][on_[i]++]=next;pend[np++]=next;next++;}
    if(keeper){up[U++]=N;easy=1;}
    if(U>1&&easy){ // everyone who is on now shares, over each other if needed
      stamp++;int p=0;
      for(int a=0;a<U;a++){int i=up[a],w=0;for(int k=0;k<n[i];k++){int x=h[i][k];if(m[x].got>=0||m[x].t<t-TTL)continue;h[i][w++]=x;if(mark[x]!=stamp){mark[x]=stamp;pool[p++]=x;}}n[i]=w;
        w=0;for(int k=0;k<on_[i];k++){int x=own[i][k];if(m[x].got>=0||m[x].t<t-TTL)continue;own[i][w++]=x;if(mark[x]!=stamp){mark[x]=stamp;pool[p++]=x;}}on_[i]=w;}
      for(int k=0;k<p;k++){int x=pool[k],b=m[x].to;if(on[(size_t)b*T+t])m[x].got=t;}
      for(int a=0;a<U;a++){int i=up[a];
        if(MIX&&n[i]+p>room[i]){stamp++;int w=0;for(int k=0;k<n[i];k++){mark[h[i][k]]=stamp;pk[w].h=draw(i,h[i][k]);pk[w++].x=h[i][k];}int old=w;for(int k=0;k<p;k++){int x=pool[k];if(m[x].got<0&&mark[x]!=stamp&&m[x].from!=i){pk[w].h=draw(i,x);pk[w++].x=x;}}
          if(w>old){if(w>room[i])qsort(pk,w,sizeof(Pick),cmpk);n[i]=w<room[i]?w:room[i];for(int k=0;k<n[i];k++)h[i][k]=pk[k].x;}continue;}
        if(n[i]>=room[i])continue;stamp++;for(int k=0;k<n[i];k++)mark[h[i][k]]=stamp;for(int k=0;k<p&&n[i]<room[i];k++){int x=pool[k];if(m[x].got<0&&mark[x]!=stamp&&m[x].from!=i)h[i][n[i]++]=x;}}
    }}
  // due: the end of the first visit after sending
  int A=0,ok=0,dy=0,lost=0;
  for(int k=0;k<M;k++){Msg*x=m+k;if(x->t<WARM*DAY||x->t>(DAYS-5)*DAY)continue;uint8_t*o=on+(size_t)x->to*T;int t=x->t;while(t<T&&!(o[t]&2))t++;if(t>=T)continue;while(t<T&&(o[t]&2))t++;A++;ok+=x->got>=0&&x->got<=t;dy+=x->got>=0&&x->got<=t+DAY;lost+=x->got<0;}
  Out z={100.*ok/(A?A:1),100.*dy/(A?A:1),100.*lost/(A?A:1),tot/((DAYS-WARM)*DAY)};
  for(int i=0;i<P;i++){free(h[i]);free(own[i]);}free(h);free(own);free(n);free(room);free(on_);free(oc);free(on);free(hard);free(act);free(m);free(s);free(cnt);free(ord);free(mark);free(pool);free(up);free(pend);free(last);free(pk);return z;}
int main(int c,char**v){double nat=c>1?atof(v[1]):.3;HOLD=c>2?atoi(v[2]):700;int only=c>3?atoi(v[3]):-1;MIX=c>4?atoi(v[4]):1;int NS[]={5,10,20,50,100,200,400};
  printf("%.0f%% of phones cannot meet each other directly, a phone holds %d messages for others%s\n",100*nat,HOLD,MIX?", each phone its own random choice":"");
  struct{const char*n;double v,m;}U[]={{"now and then: 2 visits of 2 minutes",2,2},{"daily: 5 visits of 3 minutes",5,3},{"often: 12 visits of 4 minutes",12,4}};double ST[]={0,.05,.1,.25};
  for(int a=0;a<3;a++){if(only>=0&&a!=only)continue;printf("\n%s\n%-22s",U[a].n,"stays connected");for(int k=0;k<7;k++)printf("%7d",NS[k]);printf("   people\n");
    for(int s=0;s<5;s++){Use w={U[a].v,U[a].m,s<4?ST[s]:0};int kp=s==4;if(kp)printf("%-22s","nobody, with a keeper");else printf("%3.0f%% of the phones     ",100*ST[s]);
      for(int k=0;k<7;k++){int R=NS[k]<=20?100:NS[k]<=50?30:NS[k]<=100?12:NS[k]<=200?6:2;double ok=0;
        #pragma omp parallel for schedule(dynamic) reduction(+:ok)
        for(int q=0;q<R;q++){Out z=run(NS[k],w,kp,nat,1+q*7919+k*131+a*17+s*3);ok+=z.ok/R;}
        printf("%6.0f%%",ok);fflush(stdout);}
      printf("\n");}}
}
