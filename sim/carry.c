// Who carries what: a changed profile inside my circle, and the steps between two people who may date.
// gcc -O3 -march=native -fopenmp sim/carry.c -o carry -lm && ./carry 8 0 && ./carry 8 0.1     (friends each, share of phones that stay connected)
// A model, not the app: 200,000 people, friendships as in scale.c, the app open 8 times a day for 5 minutes between 8:00 and 23:00.
// Every connection works, phones find each other at once, and every friend is willing to carry. So real phones will be slower.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
typedef uint32_t u32; typedef uint64_t u64;
enum{COM=150,DAY=1440,DAYS=28,T=DAY*DAYS,W=T/64+1,H=6};
static u64 mix(u64 x){x+=0x9e3779b97f4a7c15ull;x=(x^(x>>30))*0xbf58476d1ce4e5b9ull;x=(x^(x>>27))*0x94d049bb133111ebull;return x^(x>>31);}
static inline u32 rnd(u64*s,u32 n){*s+=0x9e3779b97f4a7c15ull;return (u32)(((mix(*s)>>32)*n)>>32);}
static inline double uni(u64*s){*s+=0x9e3779b97f4a7c15ull;return (mix(*s)>>11)*0x1p-53;}
static u32 M,AREA,*off,*adj;
static void build(double mean){ // the same as in scale.c
  u32 cap=(u32)(M*(mean/2+2)); u32(*e)[2]=malloc(8ull*cap); u64 s=7; u32 n=0;
  for(u32 i=1;i<M;i++){u32 g=i/COM*COM,a=i/AREA*AREA; u32 j= i>g? g+rnd(&s,i-g) : i>a? a+rnd(&s,i-a) : rnd(&s,i); e[n][0]=i;e[n++][1]=j;}
  while(n<M*mean/2){u32 i=rnd(&s,M); if(uni(&s)>pow(uni(&s),0.8)) i=i/7*7; if(i>=M)continue; double p=uni(&s); u32 g=i/COM*COM,a=i/AREA*AREA,j= p<.6? g+rnd(&s,COM) : p<.9? a+rnd(&s,AREA) : rnd(&s,M); if(j>=M||j==i)continue; e[n][0]=i;e[n++][1]=j;}
  off=calloc(M+2,4); for(u32 k=0;k<n;k++){off[e[k][0]+1]++;off[e[k][1]+1]++;} for(u32 i=0;i<M;i++)off[i+1]+=off[i]; adj=malloc(8ull*n); u32*p=malloc(4ull*M); memcpy(p,off,4ull*M);
  for(u32 k=0;k<n;k++){adj[p[e[k][0]]++]=e[k][1];adj[p[e[k][1]]++]=e[k][0];} free(e);free(p);
}
static u32 bfs(u32 me,u32 not,u32*q,uint8_t*d,u32 lim){memset(d,255,M);d[me]=0;u32 h=0,t=0;q[t++]=me;while(h<t){u32 i=q[h++];if(d[i]>=lim)break;for(u32 k=off[i];k<off[i+1];k++){u32 j=adj[k];if((i==me&&j==not)||(i==not&&j==me))continue;if(d[j]==255){d[j]=d[i]+1;q[t++]=j;}}}return t;}
static u64*on; static double always;
static void times(u32 i){u64*o=on+(u64)i*W,s=mix(i*77ull+5);if(uni(&s)<always){memset(o,255,8*W);return;}memset(o,0,8*W);for(int d=0;d<DAYS;d++)for(int k=0;k<8;k++){u32 t=d*DAY+480+rnd(&s,895);for(int x=0;x<5;x++)o[(t+x)>>6]|=1ull<<((t+x)&63);}}
static u32 both(u32 a,u32 b,u32 t){const u64*x=on+(u64)a*W,*y=on+(u64)b*W;u32 w=t>>6;if(w>=W)return T;u64 v=x[w]&y[w]&(~0ull<<(t&63));while(!v){if(++w>=W)return T;v=x[w]&y[w];}u32 r=(w<<6)+__builtin_ctzll(v);return r<T?r:T;}

static int**ol,*on_n;enum{AR=50000};
static inline int isOn(u32 i,u32 t){return on[(u64)i*W+(t>>6)]>>(t&63)&1;}
static u32 opens(u32 i,u32 t){return both(i,i,t);} // the next moment someone has the app open
// Earliest arrival at everyone in q over friendships. copies: friends also keep it for the sender's other friends.
static void spread(u32 me,u32 t0,const u32*q,u32 n,const uint8_t*d,u32*at,int copies){
  for(u32 i=0;i<n;i++)at[q[i]]=T;
  at[me]=t0;
  for(int ch=1,k=0;ch&&k<16;k++){ch=0;for(u32 i=0;i<n;i++){u32 u=q[i];if(at[u]>=T||d[u]>=4)continue;u32 fr[64],tf[64];int nf=0;if(copies)for(u32 e=off[u];e<off[u+1]&&nf<64;e++){fr[nf]=adj[e];tf[nf]=both(u,adj[e],at[u]);nf++;}
    for(u32 e=off[u];e<off[u+1];e++){u32 w=adj[e];if(d[w]>4||at[w]<=at[u])continue;u32 z=both(u,w,at[u]);for(int y=0;y<nf;y++)if(fr[y]!=w&&tf[y]<z){u32 g=both(fr[y],w,tf[y]);if(g<z)z=g;}if(z<at[w]){at[w]=z;ch=1;}}}}
}
static int cmp(const void*a,const void*b){double x=*(double*)a,y=*(double*)b;return x<y?-1:x>y;}
static void line(const char*n,double*x,int k){qsort(x,k,8,cmp);int d1=0,d3=0,d7=0;for(int i=0;i<k;i++){d1+=x[i]<=24;d3+=x[i]<=72;d7+=x[i]<=168;}printf("%-58s| %3.0f%% | %3.0f%% | %3.0f%% | %4.0f h | %4.0f h\n",n,100.*d1/k,100.*d3/k,100.*d7/k,x[k/2],x[k*9/10]);}
int main(int c,char**v){
  M=200000;double mean=c>1?atof(v[1]):8;always=c>2?atof(v[2]):0;AREA=AR;build(mean);on=malloc(8ull*W*M);
  #pragma omp parallel for
  for(u32 i=0;i<M;i++)times(i);
  int NA=M/AREA;ol=calloc(NA*T,sizeof*ol);on_n=calloc(NA*T,4);
  #pragma omp parallel for schedule(dynamic,64)
  for(int t=DAY;t<DAY*10;t++)for(int a=0;a<NA;a++){int*l=malloc(4*AREA),n=0;for(u32 i=a*AREA;i<(u32)(a+1)*AREA;i++)if(isOn(i,t))l[n++]=i;ol[a*T+t]=realloc(l,4*(n+1));on_n[a*T+t]=n;}
  printf("%.0f friends each, %.0f%% of phones stay connected\n\n1. A changed profile. Share of the people within 4 handshakes who have it after 1, 3, 7 days, and when half and 90%% have it\n%-58s|  1 d |  3 d |  7 d |  half  |  90%%\n",mean,100*always,"");
  enum{R=60};const char*nm[]={"friends only, handed over directly","friends only, friends also keep copies","any phone, kept by people within reach"};
  static double h[3][R*400];int hn[3]={0};
  #pragma omp parallel
  {u32*q=malloc(4ull*M),*at=malloc(4ull*M);uint8_t*d=malloc(M);int(*pe)[13]=malloc(sizeof(*pe)*M);
  #pragma omp for schedule(dynamic,1)
  for(int x=0;x<R;x++){u64 s=mix(x+900);u32 me=rnd(&s,M),n=bfs(me,M,q,d,4),t0=opens(me,DAY+480+rnd(&s,890));
    for(int m=0;m<3;m++){
      if(m<2)spread(me,t0,q,n,d,at,m);
      else{memset(at,255,4ull*M);at[me]=t0;for(u32 i=0;i<n;i++)pe[q[i]][12]=0;u32 left=n-1;
        for(u32 t=t0;t<t0+7*DAY&&left;t++)for(u32 i=0;i<n;i++){u32 u=q[i];if(!isOn(u,t)){pe[u][12]=0;continue;}int a=u/AREA,k=on_n[a*T+t];
          if(!pe[u][12]||((t+u)%30==0&&always>0)){for(int y=0;y<12;y++)pe[u][y]=ol[a*T+t][rnd(&s,k)];pe[u][12]=1;} // 24 lines at most, half of them opened by this phone
          for(int y=0;y<12;y++){u32 w=pe[u][y];if(d[w]>4||w==u||!isOn(w,t))continue;if(at[u]<=t&&at[w]==~0u){at[w]=t+1;left--;}else if(at[w]<=t&&at[u]==~0u){at[u]=t+1;left--;}}
          if(at[u]<=t)for(u32 e=off[u];e<off[u+1];e++){u32 w=adj[e];if(d[w]<=4&&at[w]==~0u&&isOn(w,t)){at[w]=t+1;left--;}}}}
      double tmp[400];for(int y=0;y<400;y++){u32 w=q[1+rnd(&s,n-1)];tmp[y]=at[w]>=T?9999:(at[w]-t0)/60.;} // everyone's own circle counts the same
      #pragma omp critical
      {memcpy(h[m]+hn[m],tmp,sizeof tmp);hn[m]+=400;}
    }}
  free(q);free(at);free(d);free(pe);}
  for(int m=0;m<3;m++)line(nm[m],h[m],hn[m]);
  // The same for someone with one friend: everything has to pass through that one phone
  static double lone[2][60*100];int ln=0,has1=0;for(u32 i=0;i<M;i++)has1+=off[i+1]-off[i]==1;
  if(has1>M/1000){
    #pragma omp parallel
    {u32*q=malloc(4ull*M),*at=malloc(4ull*M);uint8_t*d=malloc(M);
    #pragma omp for schedule(dynamic,1)
    for(int x=0;x<60;x++){u64 s=mix(x+77);u32 me;do me=rnd(&s,M);while(off[me+1]-off[me]!=1);u32 n=bfs(me,M,q,d,4),t0=opens(me,DAY+480+rnd(&s,890));u64 s2=s;
      for(int m=0;m<2;m++){spread(me,t0,q,n,d,at,m);s=s2;for(int y=0;y<100;y++){u32 w=q[1+rnd(&s,n-1)];lone[m][x*100+y]=at[w]>=T?9999:(at[w]-t0)/60.;}}}
    free(q);free(at);free(d);}
    ln=6000;printf("\nThe same, for the %.1f%% with only one friend\n",100.*has1/M);for(int m=0;m<2;m++)line(nm[m],lone[m],ln);
  }
  // Two people who are not friends, 2 to 4 handshakes apart. Question, answer, like, first message: each waits for the one before.
  enum{P=600};static double g[4][2][P];const char*gn[]={"directly, both online","directly, or my own friends carry it","directly, or friend to friend along the whole way","any phone, at best"};
  #pragma omp parallel
  {u32*q=malloc(4ull*M),*at=malloc(4ull*M);uint8_t*d=malloc(M);
  #pragma omp for schedule(dynamic,1)
  for(int x=0;x<P;x++){u64 s=mix(x+5000);u32 a,b,n;do{a=rnd(&s,M);n=bfs(a,M,q,d,4);b=q[rnd(&s,n)];}while(d[b]<2);u32 t0=opens(a,DAY+480+rnd(&s,890));
    for(int m=0;m<4;m++){u32 t=t0;for(int step=0;step<4&&t<T;step++){u32 f=step&1?b:a,w=step&1?a:b;if(step>1)t=opens(f,t+10);if(t>=T)break; // question and answer go by themselves. For the like and the message someone has to open the app and look
        u32 z=both(f,w,t);
        if(m==1)for(u32 e=off[f];e<off[f+1];e++){u32 y=both(f,adj[e],t);if(y<z){y=both(adj[e],w,y);if(y<z)z=y;}}
        if(m==2){n=bfs(f,M,q,d,4);spread(f,t,q,n,d,at,0);if(d[w]<=4&&at[w]<z)z=at[w];}
        if(m==3)z=opens(w,t+10); // ten minutes to get around
        t=z;if(!step)g[m][0][x]=t>=T?9999:(t-t0)/60.;}
      g[m][1][x]=t>=T?9999:(t-t0)/60.;}}
  free(q);free(at);free(d);}
  for(int k=0;k<2;k++){printf("\n2%c. Two people who may date, %s\n%-58s|  1 d |  3 d |  7 d |  half  |  90%%\n",'a'+k,k?"four steps: question, answer, like, first message":"one step","");for(int m=0;m<4;m++)line(gn[m],g[m][k],P);}
}
