// A dating network of its own: every phone in it keeps and passes on what it gets. How fast does a card, a like and a match get there?
// gcc -O3 -march=native -fopenmp sim/dating.c -o dating -lm && ./dating
// A model, not the app. People who date in one area, the app open 8 times a day for 5 minutes between 8:00 and 23:00, up to 24 lines per phone.
// "Lines work" is the share of pairs of phones that can connect at all: two phones on mobile data often cannot.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef uint64_t u64;typedef uint8_t u8;
enum{DAY=1440,DAYS=16,T=DAY*DAYS};
static u64 mix(u64 x){x+=0x9e3779b97f4a7c15ull;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return x^(x>>31);}
static double uni(u64*s){*s+=0x9e3779b97f4a7c15ull;return(mix(*s)>>11)*0x1p-53;}
static int N;static u8*on;static double ok;
static int works(int a,int b){if(a>b){int t=a;a=b;b=t;}u64 s=mix((u64)a<<32|b);return uni(&s)<ok;}
static int opens(int i,int t){while(t<T&&!on[(long)t*N+i])t++;return t;}
// When does something from a reach b? all: every phone in the network passes it on. Otherwise only when both are online.
static int reach(int a,int b,int t,int all,u64*s,u8*has,int*l,int*pr,int*start){
  if(!all){if(!works(a,b))return T;for(;t<T;t++)if(on[(long)t*N+a]&&on[(long)t*N+b])return t;return T;}
  memset(has,0,N);has[a]=1;memset(start,0,4*N);
  for(;t<T;t++){const u8*o=on+(long)t*N;int n=0;for(int i=0;i<N;i++)if(o[i])l[n++]=i;else start[i]=0;
    for(int k=0;k<n;k++){int u=l[k];if(!start[u]){start[u]=1;for(int y=0;y<12;y++)pr[u*12+y]=l[(int)(uni(s)*n)];}
      for(int y=0;y<12;y++){int w=pr[u*12+y];if(w==u||!o[w]||has[u]==has[w]||!works(u,w))continue;if(has[u]==1&&!has[w])has[w]=2;else if(has[w]==1&&!has[u])has[u]=2;}}
    for(int k=0;k<n;k++)if(has[l[k]]==2)has[l[k]]=1; // one step a minute
    if(has[b])return t+1;}
  return T;}
static int cmp(const void*a,const void*b){double x=*(double*)a,y=*(double*)b;return x<y?-1:x>y;}
int main(void){
  int ns[]={30,100,1000,10000};double oks[]={1,.6};printf("%-7s| %-10s| %-26s| one step: 1 d, 3 d, half, 90%%   | like, like back, first message: 1 d, 3 d, half, 90%%\n","people","lines work","who passes it on");
  for(int q=0;q<2;q++)for(int z=0;z<4;z++){N=ns[z];ok=oks[q];on=calloc((long)T*N,1);
    for(int i=0;i<N;i++){u64 s=mix(i*77ull+5);for(int d=0;d<DAYS;d++)for(int k=0;k<8;k++){int t=d*DAY+480+uni(&s)*895;for(int x=0;x<5;x++)on[(long)(t+x)*N+i]=1;}}
    for(int all=0;all<2;all++){enum{P=400};static double g[2][P];
      #pragma omp parallel
      {u8*has=malloc(N);int*l=malloc(4*N),*pr=malloc(48*N),*st=malloc(4*N);
      #pragma omp for schedule(dynamic,1)
      for(int x=0;x<P;x++){u64 s=mix(x+31);int a=uni(&s)*N,b;do b=uni(&s)*N;while(b==a);int t0=opens(a,DAY+480+uni(&s)*890),t=t0;
        for(int k=0;k<3;k++){int f=k&1?b:a,w=k&1?a:b;if(k)t=opens(f,t+10);if(t<T)t=reach(f,w,t,all,&s,has,l,pr,st);if(!k)g[0][x]=t>=T?9999:(t-t0)/60.;}
        g[1][x]=t>=T?9999:(t-t0)/60.;}
      free(has);free(l);free(pr);free(st);}
      printf("%-7d| %9.0f%% | %-26s|",N,100*ok,all?"every phone in the network":"nobody, both online");
      for(int k=0;k<2;k++){qsort(g[k],P,8,cmp);int d1=0,d3=0;for(int i=0;i<P;i++){d1+=g[k][i]<=24;d3+=g[k][i]<=72;}char m[2][12];double v[2]={g[k][P/2],g[k][P*9/10]};for(int y=0;y<2;y++)if(v[y]>=9999)strcpy(m[y],"never");else sprintf(m[y],"%.0f h",v[y]);printf(" %3.0f%%, %3.0f%%, %6s, %6s   |",100.*d1/P,100.*d3/P,m[0],m[1]);}
      printf("\n");}
    free(on);}
}
