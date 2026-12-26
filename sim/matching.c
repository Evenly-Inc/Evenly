// How should the cards be ordered so that as many people as possible find a match, and attention is shared? A model, to compare ideas.
//   gcc -O3 -march=native -fopenmp sim/matching.c -o matching -lm && ./matching 600 600 14 20     (women, men, days, cards a day)
// Women are the choosy side here, like in most studies of dating apps. Two more numbers set how choosy women and men are,
// and a third how much people who are liked more also ask more (0: not at all, 0.5: a lot).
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
static int M[2],DAYS,CARDS; // 0: women, 1: men
 static float *taste[2]; static float att[2][N_MAX],pick[2][N_MAX];
typedef struct{uint64_t s;}Rng; static inline double u(Rng*r){r->s+=0x9e3779b97f4a7c15ull;uint64_t x=r->s;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return((x^(x>>31))>>11)*0x1p-53;}
static double gauss(Rng*r){return sqrt(-2*log(u(r)+1e-12))*cos(6.283185307*u(r));}
// Would i (side s) like j? Shared attractiveness counts for `common`, own taste for the rest.
static float common=0.6f; static inline int likes(int s,int i,int j){return common*att[1-s][j]+(1-common)*taste[s][(size_t)i*M[1-s]+j]*1.3f>pick[s][i];}
enum{RANDOM,POPULAR,NOW,SPREAD,MUTUAL,LEAGUE,LEAGUE_WIDE,LEAGUE_SOFT,MODES}; static const char*NAME[]={"by chance","popular people first","as it is now (busy people later)","fair share of being seen","chance of liking each other + fair share","leagues, others hidden (+-2 of 10)","leagues, wide (+-4 of 10)","own league first, others when it is empty"};
typedef struct{double matches,none[2],three[2],top[2],never[2],empty[2];}Res; // never: cards of people who would not like you back
static int cmpf(const void*a,const void*b){float x=*(float*)a,y=*(float*)b;return x<y?-1:x>y;}
#define AT(s,i,j) ((size_t)(s)*M[0]*M[1]+(size_t)(i)*M[1-(s)]+(j))
static Res run(int mode,uint64_t seed){
  Rng r={seed}; Res z={0}; static __thread int m[2][N_MAX],lk[2][N_MAX],sh[2][N_MAX],gave[2][N_MAX],saw[2][N_MAX]; uint8_t*done=calloc(2*(size_t)M[0]*M[1],1),*liked=calloc(2*(size_t)M[0]*M[1],1);
  memset(m,0,sizeof m);memset(lk,0,sizeof lk);memset(sh,0,sizeof sh);memset(gave,0,sizeof gave);memset(saw,0,sizeof saw); float sc[N_MAX],lev[2][N_MAX]; int ord[N_MAX]; double never[2]={0},seen[2]={0},empty[2]={0};
  for(int d=0;d<DAYS;d++){
    for(int s=0;s<2;s++){int N=M[s];float t[N_MAX];for(int j=0;j<N;j++){lev[s][j]=(lk[s][j]+2.f)/(sh[s][j]+8.f);t[j]=lev[s][j];}qsort(t,N,4,cmpf);for(int j=0;j<N;j++){int lo=0,hi=N;while(lo<hi){int q=(lo+hi)/2;if(t[q]<lev[s][j])lo=q+1;else hi=q;}lev[s][j]=10.f*lo/N;}}
    for(int s=0;s<2;s++){ int t=1-s; double avg=0;for(int j=0;j<M[t];j++)avg+=sh[t][j];avg=avg/M[t]+1; for(int i=0;i<M[s];i++){
      int n=0; float mine=(lk[s][i]+2.f)/(sh[s][i]+8.f), open=(gave[s][i]+3.f)/(saw[s][i]+10.f);
      for(int j=0;j<M[t];j++){ if(done[AT(s,i,j)])continue; double w=1; float share=avg/(sh[t][j]+1.f), his=(lk[t][j]+2.f)/(sh[t][j]+8.f), hers=(gave[t][j]+3.f)/(saw[t][j]+10.f);
        double busy=lk[t][j]*0.15; int far=fabsf(lev[t][j]-lev[s][i])>(mode==LEAGUE_WIDE?4:2)&&sh[t][j]>10&&sh[s][i]>10, later=0;
        if(mode==POPULAR)w=pow(his,4); else if(mode==NOW)w=1/(1+busy/3); else if(mode==SPREAD)w=pow(share,2);
        else if(mode==MUTUAL){ double back=1/(1+exp(-(log(mine/(1-mine))+log(hers/(1-hers))+1.0))),go=1/(1+exp(-(log(his/(1-his))+log(open/(1-open))+1.0))); w=pow(back*go,1.5)*pow(share,2); }
        else if(mode==LEAGUE||mode==LEAGUE_WIDE){ if(far)continue; w=1/(1+busy/3); } else if(mode==LEAGUE_SOFT){ later=far; w=1/(1+busy/3); }
        // Like in the app, both phones draw the same number for a pair, so two people tend to see each other on the same day.
        double x; if(mode!=RANDOM&&mode!=POPULAR&&mode!=SPREAD){ Rng p={seed^((uint64_t)d<<44)^((uint64_t)(s?j:i)<<22)^(uint64_t)(s?i:j)}; x=u(&p); } else x=u(&r);
        sc[n]=-log(x+1e-12)/w+(later?1e6:0); ord[n++]=j; }
      int k=n<CARDS?n:CARDS; empty[s]+=k<CARDS; for(int a=0;a<k;a++){int b=a;for(int c=a+1;c<n;c++)if(sc[c]<sc[b])b=c;float x=sc[a];sc[a]=sc[b];sc[b]=x;int o=ord[a];ord[a]=ord[b];ord[b]=o;
        int j=ord[a]; done[AT(s,i,j)]=1; sh[t][j]++; saw[s][i]++; seen[s]++; never[s]+=!likes(t,j,i); if(likes(s,i,j)){liked[AT(s,i,j)]=1;lk[t][j]++;gave[s][i]++; if(liked[AT(t,j,i)]){m[s][i]++;m[t][j]++;z.matches++;}} } } } }
  for(int s=0;s<2;s++){int N=M[s],none=0,three=0;float t[N_MAX];double all=0,top=0;for(int j=0;j<N;j++){none+=!m[s][j];three+=m[s][j]>=3;t[j]=lk[s][j];all+=lk[s][j];}qsort(t,N,4,cmpf);for(int j=N-N/5;j<N;j++)top+=t[j];z.none[s]=100.*none/N;z.three[s]=100.*three/N;z.top[s]=100*top/all;z.never[s]=100*never[s]/seen[s];z.empty[s]=100*empty[s]/N/DAYS;}
  free(done);free(liked);return z;}
int main(int c,char**v){M[0]=c>1?atoi(v[1]):600;M[1]=c>2?atoi(v[2]):600;DAYS=c>3?atoi(v[3]):14;CARDS=c>4?atoi(v[4]):20;double choosy=c>5?atof(v[5]):1.3,open=c>6?atof(v[6]):0.2,own=c>7?atof(v[7]):0;Rng r={42};if(M[0]>N_MAX||M[1]>N_MAX)return 1;
  for(int s=0;s<2;s++){size_t n=(size_t)M[0]*M[1];taste[s]=malloc(4*n);for(size_t k=0;k<n;k++)taste[s][k]=gauss(&r);for(int j=0;j<M[s];j++){att[s][j]=gauss(&r);pick[s][j]=(s?open:choosy)*0.75+0.3*gauss(&r)+own*att[s][j];}}
  double a=0,b=0;for(int k=0;k<400000;k++){int w=u(&r)*M[0],q=u(&r)*M[1];a+=likes(0,w,q);b+=likes(1,q,w);}
  printf("%d women, %d men (%.0f%% men), %d days, %d cards a day. Women like %.0f%% of random cards, men %.0f%%.\n\n%-42s|         | no match at all  | three or more    | cards of people who | days with too few | likes that go to\n%-42s| matches | women     men    | women     men    | would say no: w / m | cards: w / m      | the top 20%%: w / m\n",M[0],M[1],100.*M[1]/(M[0]+M[1]),DAYS,CARDS,a/4000,b/4000,"","order of the cards");
  for(int k=0;k<MODES;k++){Res t={0};int R=4;
    #pragma omp parallel for
    for(int q=0;q<R;q++){Res z=run(k,1000+q*77+k);
      #pragma omp critical
      {double*x=(double*)&t,*y=(double*)&z;for(size_t e=0;e<sizeof(Res)/sizeof(double);e++)x[e]+=y[e]/R;}}
    printf("%-42s| %7.0f |  %3.0f%%     %3.0f%%   |  %3.0f%%     %3.0f%%   |     %3.0f%% / %3.0f%%     |    %3.0f%% / %3.0f%%    |    %3.0f%% / %3.0f%%\n",NAME[k],t.matches,t.none[0],t.none[1],t.three[0],t.three[1],t.never[0],t.never[1],t.empty[0],t.empty[1],t.top[0],t.top[1]);fflush(stdout);}
}
