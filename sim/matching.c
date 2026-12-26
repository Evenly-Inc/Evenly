// How should the cards be ordered so that as many people as possible find a match, and attention is shared? A model, to compare ideas.
//   gcc -O3 -march=native -fopenmp sim/matching.c -o matching -lm && ./matching 600 14 20     (people on each side, days, cards a day)
// Everyone has a hidden attractiveness and a taste of their own. Some are choosier than others, and one side is choosier (set below).
// The phone never sees that. "As it is now" uses what phones know today. The ways below it need two rates that people would have to
// share first: how often someone is liked, and how easily they like. Choose the days so that not everybody has seen everybody.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
#include <omp.h>
#define N_MAX 4000
static int N,DAYS,CARDS; static float *taste[2]; static float att[2][N_MAX],pick[2][N_MAX];
typedef struct{uint64_t s;}Rng; static inline double u(Rng*r){r->s+=0x9e3779b97f4a7c15ull;uint64_t x=r->s;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return((x^(x>>31))>>11)*0x1p-53;}
static double gauss(Rng*r){return sqrt(-2*log(u(r)+1e-12))*cos(6.283185307*u(r));}
// Would i (side s) like j? Shared attractiveness counts for `common`, own taste for the rest.
static float common=0.6f; static inline int likes(int s,int i,int j){return common*att[1-s][j]+(1-common)*taste[s][i*N+j]*1.3f>pick[s][i];}
enum{RANDOM,POPULAR,NOW,SPREAD,MUTUAL,LEAGUE,LEAGUE_WIDE,MODES}; static const char*NAME[]={"by chance","popular people first","as it is now (busy people later)","fair share of being seen","chance of liking each other + fair share","leagues, others hidden (+-2 of 10)","leagues, wide (+-4 of 10)"};
typedef struct{double matches,none[2],three[2],top[2],useful,seen;}Res;
static int cmpf(const void*a,const void*b){float x=*(float*)a,y=*(float*)b;return x<y?-1:x>y;}
static Res run(int mode,uint64_t seed){
  Rng r={seed}; Res z={0}; static __thread int m[2][N_MAX],lk[2][N_MAX],sh[2][N_MAX],gave[2][N_MAX],saw[2][N_MAX]; uint8_t*done=calloc(2*(size_t)N*N,1),*liked=calloc(2*(size_t)N*N,1);
  memset(m,0,sizeof m);memset(lk,0,sizeof lk);memset(sh,0,sizeof sh);memset(gave,0,sizeof gave);memset(saw,0,sizeof saw); float*sc=malloc(4*N),lev[2][N_MAX]; int*ord=malloc(4*N); long seen=0;
  for(int d=0;d<DAYS;d++){
    for(int s=0;s<2;s++){float t[N_MAX];for(int j=0;j<N;j++){lev[s][j]=(lk[s][j]+2.f)/(sh[s][j]+8.f);t[j]=lev[s][j];}qsort(t,N,4,cmpf);for(int j=0;j<N;j++){int lo=0,hi=N;while(lo<hi){int q=(lo+hi)/2;if(t[q]<lev[s][j])lo=q+1;else hi=q;}lev[s][j]=10.f*lo/N;}}
    for(int s=0;s<2;s++)for(int i=0;i<N;i++){
      int n=0;double avg=0;for(int j=0;j<N;j++)avg+=sh[1-s][j];avg=avg/N+1; float mine=(lk[s][i]+2.f)/(sh[s][i]+8.f), open=(gave[s][i]+3.f)/(saw[s][i]+10.f);
      for(int j=0;j<N;j++){ if(done[(size_t)s*N*N+(size_t)i*N+j])continue; double w=1; int t=1-s; float share=avg/(sh[t][j]+1.f), his=(lk[t][j]+2.f)/(sh[t][j]+8.f), hers=(gave[t][j]+3.f)/(saw[t][j]+10.f);
        double busy=lk[t][j]*0.15; // some of the likes become waiting messages
        if(mode==POPULAR)w=pow(his,4); else if(mode==NOW)w=1/(1+busy/3); else if(mode==SPREAD)w=pow(share,2);
        else if(mode==MUTUAL){ /* chance that j likes i back, from how often i is liked and how easily j likes; and that i likes j */ double back=1/(1+exp(-(log(mine/(1-mine))+log(hers/(1-hers))+1.0))),go=1/(1+exp(-(log(his/(1-his))+log(open/(1-open))+1.0))); w=pow(back*go,1.5)*pow(share,2); }
        else if(mode==LEAGUE||mode==LEAGUE_WIDE){ if(fabsf(lev[t][j]-lev[s][i])>(mode==LEAGUE?2:4)&&sh[t][j]>10&&sh[s][i]>10)continue; w=1/(1+busy/3); }
        // Like in the app, both phones draw the same number for a pair, so two people tend to see each other on the same day.
        double x; if(mode==NOW||mode==LEAGUE||mode==LEAGUE_WIDE||mode==MUTUAL){ Rng p={seed^((uint64_t)d<<44)^((uint64_t)(s?j:i)<<22)^(uint64_t)(s?i:j)}; x=u(&p); } else x=u(&r);
        sc[n]=-log(x+1e-12)/w; ord[n++]=j; }
      int k=n<CARDS?n:CARDS; for(int a=0;a<k;a++){int b=a;for(int c=a+1;c<n;c++)if(sc[c]<sc[b])b=c;float x=sc[a];sc[a]=sc[b];sc[b]=x;int o=ord[a];ord[a]=ord[b];ord[b]=o;
        int j=ord[a],t=1-s; done[(size_t)s*N*N+(size_t)i*N+j]=1; sh[t][j]++; saw[s][i]++; seen++; if(likes(s,i,j)){liked[(size_t)s*N*N+(size_t)i*N+j]=1;lk[t][j]++;gave[s][i]++; if(liked[(size_t)t*N*N+(size_t)j*N+i]){m[s][i]++;m[t][j]++;z.matches++;}} } } }
  for(int s=0;s<2;s++){int none=0,three=0;float t[N_MAX];double all=0,top=0;for(int j=0;j<N;j++){none+=!m[s][j];three+=m[s][j]>=3;z.useful+=m[s][j]<5?m[s][j]:5;t[j]=lk[s][j];all+=lk[s][j];}qsort(t,N,4,cmpf);for(int j=N-N/5;j<N;j++)top+=t[j];z.none[s]=100.*none/N;z.three[s]=100.*three/N;z.top[s]=100*top/all;}
  z.seen=seen;free(done);free(liked);free(sc);free(ord);return z;}
int main(int c,char**v){N=c>1?atoi(v[1]):600;DAYS=c>2?atoi(v[2]):14;CARDS=c>3?atoi(v[3]):20;double choosy=c>4?atof(v[4]):1.3,open=c>5?atof(v[5]):0.2;Rng r={42};
  for(int s=0;s<2;s++){taste[s]=malloc(4ull*N*N);for(long k=0;k<(long)N*N;k++)taste[s][k]=gauss(&r);for(int j=0;j<N;j++){att[s][j]=gauss(&r);pick[s][j]=(s?open:choosy)*0.75+0.3*gauss(&r);}}
  double a=0,b=0;for(int k=0;k<400000;k++){a+=likes(0,u(&r)*N,u(&r)*N);b+=likes(1,u(&r)*N,u(&r)*N);}
  printf("%d on each side, %d days, %d cards a day. The choosy side likes %.0f%% of random cards, the other %.0f%%.\n\n%-40s| matches | no match at all    | three or more      | likes that go to the 20%% most liked\n%-40s|         | choosy   other     | choosy   other     | among choosy  among other\n",N,DAYS,CARDS,a/4000,b/4000,"order of the cards","");
  for(int k=0;k<MODES;k++){Res t={0};int R=4;
    #pragma omp parallel for
    for(int q=0;q<R;q++){Res z=run(k,1000+q*77+k);
      #pragma omp critical
      {t.matches+=z.matches/R;for(int s=0;s<2;s++){t.none[s]+=z.none[s]/R;t.three[s]+=z.three[s]/R;t.top[s]+=z.top[s]/R;}}}
    printf("%-40s| %7.0f |  %4.0f%%   %4.0f%%     |  %4.0f%%   %4.0f%%     |     %3.0f%%         %3.0f%%\n",NAME[k],t.matches,t.none[0],t.none[1],t.three[0],t.three[1],t.top[0],t.top[1]);fflush(stdout);}
}
