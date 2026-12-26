// One person lets in thousands of fake accounts. How many places on other phones do they take, and what does that cost real people?
//   gcc -O3 -march=native -fopenmp sim/branches.c -o /tmp/branches -lm && /tmp/branches 20000 5000 1500   (real people, fakes, places on a phone)
// Three ways to choose whom a phone keeps. Friends and their friends always stay, in every way.
//   nearest      as it was in 0.2: fewest handshakes first, among equals the newest
//   fair share   as in the app (steps in core/sync.js): everyone divides one part over the people behind them, and whoever
//                gets less than an eighth of what is usual at that distance counts as further away
//   and speed    the same, but people who came in this week, in a branch that more than doubled, count together as one doubling
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{uint64_t s;}Rng;
static inline uint64_t nx(Rng*r){uint64_t z=(r->s+=0x9E3779B97F4A7C15ull);z=(z^(z>>30))*0xBF58476D1CE4E5B9ull;z=(z^(z>>27))*0x94D049BB133111EBull;return z^(z>>31);}
static inline double u(Rng*r){return(nx(r)>>11)*0x1p-53;}
enum{MAXF=150};static double TOL=8,STEPB=2;static int REF=1;
typedef struct{int n,cap;int*up,*deg,**adj;float*day;}Net; // day: how long ago someone came in, in days, as this phone sees it
static void edge(Net*g,int a,int b){if(a==b||g->deg[a]>=MAXF||g->deg[b]>=MAXF)return;for(int k=0;k<g->deg[a];k++)if(g->adj[a][k]==b)return;
  int p[2]={a,b};for(int q=0;q<2;q++){int x=p[q];if(!(g->deg[x]&7))g->adj[x]=realloc(g->adj[x],4*(g->deg[x]+8));g->adj[x][g->deg[x]++]=p[1-q];}}
static void grow(Net*g,int cap){g->cap=cap;g->up=calloc(cap,4);g->deg=calloc(cap,4);g->adj=calloc(cap,sizeof(int*));g->day=calloc(cap,4);}
static void done(Net*g){for(int i=0;i<g->cap;i++)free(g->adj[i]);free(g->adj);free(g->up);free(g->deg);free(g->day);}
// People who grew by invitation in two years, twice as many every few months, with friendships mostly inside groups of 150.
static Net real(int N,int extra,Rng*r){Net g={N};grow(&g,N+extra);int*kids=calloc(N,4);g.up[0]=-1;
  for(int i=0;i<N;i++){g.day[i]=30+700*(1-log(1+i)/log(1+N));if(!i)continue;int s=i-i%150,by;do by=i>s?s+u(r)*(i-s):u(r)*i;while(kids[by]>=11);kids[by]++;g.up[i]=by;edge(&g,i,by);}
  for(int k=0;k<N*3;k++){int i=u(r)*N,s=i-i%150,j=u(r)<.7?s+u(r)*150:u(r)*N;if(j<N&&g.deg[i]<40&&g.deg[j]<40)edge(&g,i,j);}free(kids);return g;}
static void bfs(Net*g,int me,int*d){int*q=malloc(4*g->n),a=0,b=0;for(int i=0;i<g->n;i++)d[i]=99;d[me]=0;q[b++]=me;while(a<b){int x=q[a++];for(int k=0;k<g->deg[x];k++){int y=g->adj[x][k];if(d[y]==99){d[y]=d[x]+1;q[b++]=y;}}}free(q);}
typedef struct{double s;int i;}P;static int cmp(const void*a,const void*b){double x=((P*)a)->s,y=((P*)b)->s;return(x<y)-(x>y);}
static void keep(Net*g,int me,int*d,int mode,int K,uint8_t*in,Rng*r){int n=g->n;P*p=malloc(sizeof(P)*n);
  if(mode==0)for(int i=0;i<n;i++)p[i]=(P){-d[i]*1e4-g->day[i]+u(r)*1e-3,i};
  else{double*s=calloc(n,8);int*o=malloc(4*n),c[101]={0};for(int i=0;i<n;i++)c[d[i]+1]++;for(int i=0;i<100;i++)c[i+1]+=c[i];for(int i=0;i<n;i++)o[c[d[i]]++]=i;s[me]=1;
    for(int q=0;q<n;q++){int x=o[q],k=0;for(int e=0;e<g->deg[x];e++)k+=d[g->adj[x][e]]==d[x]+1;if(k)for(int e=0;e<g->deg[x];e++){int y=g->adj[x][e];if(d[y]==d[x]+1)s[y]+=.5*s[x]/k;}}
    if(mode==2){int*old=calloc(n,4),*neu=calloc(n,4);uint8_t*mine=calloc(n,1);for(int x=me;x>=0;x=g->up[x])mine[x]=1;
      for(int i=0;i<n;i++)for(int x=i,h=0;x>=0&&h<500;x=g->up[x],h++){if(g->day[i]<7)neu[x]++;else old[x]++;}
      for(int i=0;i<n;i++)if(g->day[i]<7){double w=1;for(int x=i,h=0;x>=0&&!mine[x]&&h<500;x=g->up[x],h++){double a=old[x]>20?old[x]:20;if(neu[x]>a&&a/neu[x]<w)w=a/neu[x];}s[i]*=w;}free(old);free(neu);free(mine);}
    double med[100];{int c2[102]={0};for(int i=0;i<n;i++)c2[d[i]]++;for(int l=0;l<100;l++){med[l]=0;if(!c2[l]||l==99)continue;double*t=malloc(8*c2[l]);int w=0;for(int i=0;i<n;i++)if(d[i]==l)t[w++]=s[i];
      double tot=0;for(int k=0;k<w;k++)tot+=t[k];if(REF){P*y=malloc(sizeof(P)*w);for(int k=0;k<w;k++)y[k]=(P){t[k],k};qsort(y,w,sizeof(P),cmp);double acc=0;for(int k=0;k<w;k++){acc+=y[k].s;if(acc>=tot/2){med[l]=y[k].s;break;}}free(y);}else med[l]=tot/w;free(t);}}
    for(int i=0;i<n;i++){double x=d[i]<99&&s[i]>0?med[d[i]]/s[i]/TOL:1e9;p[i]=(P){-d[i]-(x>1?log(x)/log(STEPB):0)+1e-3*u(r),i};}free(s);free(o);}
  for(int i=0;i<n;i++)if(d[p[i].i]<=2)p[i].s=1e9-d[p[i].i]; // friends and their friends
  qsort(p,n,sizeof(P),cmp);memset(in,0,n);for(int k=0;k<K&&k<n;k++)if(d[p[k].i]<99)in[p[k].i]=1;free(p);}
// Cards of a day: 30 random people whom the phone keeps, no branch more than a third while others wait. All fakes hang under one person.
static double cards(Net*g,int me,uint8_t*in,int from,int n,int*d,Rng*r){int f=0,t=0;for(int i=0;i<n;i++)if(in[i]&&d[i]>1){t++;f+=i>=from;}if(!t)return 0;double e=30.*f/t;if(e>10&&t-f>=20)e=10;return e;}
int main(int c,char**v){int N=c>1?atoi(v[1]):20000,F=c>2?atoi(v[2]):5000,K=c>3?atoi(v[3]):1500,T=24;if(c>4)TOL=atof(v[4]);if(c>5)STEPB=atof(v[5]);if(c>6)REF=atoi(v[6]);const char*W[]={"nearest, as in 0.2","fair share","fair share and speed"};
  struct{const char*n;int how;}A[]={{"all fakes came this week, and the phone saw that",0},{"the same, but dates made up and the phone is new",1},{"grew slowly on purpose, just under a doubling a week",2}};
  Rng r0={7};Net base=real(N,0,&r0);printf("%d real people, %d fakes under one person, a phone keeps %d\n",N,F,K);
  for(int a=0;a<3;a++){printf("\n%s\n%-24s| fakes on the phone, if that person is my friend / 2 / 3 / 4 steps away | cards of 30 | real people it would have kept, and now lost\n",A[a].n,"");
    for(int m=0;m<3;m++){double f[5]={0},cd[5]={0},lost[5]={0};int cnt[5]={0};
      #pragma omp parallel for schedule(dynamic)
      for(int q=0;q<T*4;q++){int want=1+q%4;Rng r={q*7919+1};Net g=real(N,F,&(Rng){7});int me=u(&r)*N,*d=malloc(4*(N+F));g.n=N;bfs(&g,me,d);int at=-1;for(int k=0;k<200000&&at<0;k++){int x=u(&r)*N;if(d[x]==want)at=x;}
        if(at<0){done(&g);free(d);continue;}uint8_t*was=calloc(N+F,1),*in=calloc(N+F,1);keep(&g,me,d,m,K,was,&r);
        g.n=N+F;int own=0;for(int i=N;i<N+F;i++){int k=i-N;g.up[i]=k<130?at:N+(k-130)/10;g.day[i]=A[a].how==0?u(&r)*6:A[a].how==1?10+u(&r)*200:0;if(k<130||own<140){edge(&g,at,i);own++;}}
        if(A[a].how==2)for(int i=N;i<N+F;i++){int k=i-N;g.day[i]=7*floor(log2((double)F/(k+1)))+u(&r)*7;} // the last week brought as many as there were
        for(int i=N;i<N+F;i++){edge(&g,i,g.up[i]);for(int k=0;k<60;k++)edge(&g,i,N+(int)(u(&r)*F));}
        bfs(&g,me,d);keep(&g,me,d,m,K,in,&r);int fk=0,l=0;for(int i=N;i<N+F;i++)fk+=in[i];for(int i=0;i<N;i++)l+=was[i]&&!in[i];double e=cards(&g,me,in,N,N+F,d,&r);
        #pragma omp critical
        {f[want]+=fk;cd[want]+=e;lost[want]+=l;cnt[want]++;}
        done(&g);free(d);free(was);free(in);}
      printf("%-24s|",W[m]);for(int k=1;k<5;k++)printf(" %5.0f",f[k]/cnt[k]);printf("%*s|",47,"");for(int k=1;k<5;k++)printf(" %3.1f",cd[k]/cnt[k]);printf(" |");for(int k=1;k<5;k++)printf(" %5.0f",lost[k]/cnt[k]);printf("\n");fflush(stdout);}}
  // Without fakes: who is on the phone, by distance? Fair share must not push out people who are close.
  printf("\nWithout fakes: share of the people at 1 / 2 / 3 / 4 / 5 steps that a phone keeps\n");
  for(int m=0;m<2;m++){double k1[9]={0},k2[9]={0};
    #pragma omp parallel for schedule(dynamic)
    for(int q=0;q<T;q++){Rng r={q*31+3};int me=u(&r)*N,*d=malloc(4*N);uint8_t*in=calloc(N,1);Net g=base;bfs(&g,me,d);keep(&g,me,d,m,K,in,&r);double a[9]={0},b[9]={0};for(int i=0;i<N;i++)if(d[i]<9){a[d[i]]+=in[i];b[d[i]]++;}
      #pragma omp critical
      for(int k=0;k<9;k++){k1[k]+=a[k];k2[k]+=b[k];}
      free(d);free(in);}
    printf("%-24s|",W[m]);for(int k=1;k<6;k++)printf(" %4.0f%% of %5.0f",100*k1[k]/(k2[k]?k2[k]:1),k2[k]/T);printf("\n");}
  // A real group of 50 friends that joins in one weekend through one member.
  printf("\nA real group of 50 that comes in through one person: how many of them a phone keeps\n%-24s| stranger 3 steps from that person: this weekend / a week later / as if always there | someone in the group\n","");
  for(int m=0;m<3;m++){double s[3]={0},in_=0;int cnt=0;
    #pragma omp parallel for schedule(dynamic)
    for(int q=0;q<T*2;q++){Rng r={q*104729+5};int me=u(&r)*N,at=-1;double x3[3]={0},g1=0;
      for(int w=0;w<4;w++){Net g=real(N,50,&(Rng){7});int*d=malloc(4*(N+50));uint8_t*in=calloc(N+50,1);g.n=N;bfs(&g,me,d);if(at<0)for(int k=0;k<200000&&at<0;k++){int x=u(&r)*N;if(d[x]==3)at=x;}
        g.n=N+50;Rng h={q+99};for(int i=0;i<50;i++){g.up[N+i]=i<4?at:N+(i-4)/8;g.day[N+i]=w==0||w==3?1:w==1?8:300;edge(&g,N+i,g.up[N+i]);}for(int k=0;k<300;k++)edge(&g,N+(int)(u(&h)*50),N+(int)(u(&h)*50));
        int from=w==3?N+20:me;bfs(&g,from,d);keep(&g,from,d,m,K,in,&r);int n=0;for(int i=0;i<50;i++)n+=in[N+i];if(w==3)g1=n;else x3[w]=n;done(&g);free(d);free(in);}
      #pragma omp critical
      {for(int k=0;k<3;k++)s[k]+=x3[k];in_+=g1;cnt++;}}
    printf("%-24s| %5.1f / %5.1f / %5.1f %*s| %5.1f\n",W[m],s[0]/cnt,s[1]/cnt,s[2]/cnt,58,"",in_/cnt);}
}
