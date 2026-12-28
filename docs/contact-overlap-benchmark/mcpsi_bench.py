#!/usr/bin/env python3
"""Run the pinned McPSI example only after building it. Synthetic test sets.
No fake CR; fresh process per trial; verifies both results; records exact stdout.
Usage: python mcpsi_bench.py /path/to/bazel-bin/mcpsi/example/mc_psi
"""
import argparse, csv, pathlib, re, subprocess, time
def main():
 p=argparse.ArgumentParser()
 p.add_argument('binary',type=pathlib.Path)
 p.add_argument('--repeats',type=int,default=3)
 p.add_argument('--timeout',type=int,default=240)
 p.add_argument('--threads',type=int,default=1)
 p.add_argument('--quick',action='store_true',help='Only 256/0, 256/3, and 1024/3 cases')
 p.add_argument('--output',type=pathlib.Path,default=pathlib.Path('mcpsi_runs'))
 args=p.parse_args()
 binary=args.binary.resolve(); assert binary.is_file(),f'Binary not built: {binary}'
 args.output.mkdir(parents=True,exist_ok=True)
 cases=[(256,256,0),(256,256,1),(256,256,3),(256,256,10),(1024,1024,3),(4096,4096,3),(256,1024,3)]
 if args.quick: cases=[(256,256,0),(256,256,3),(1024,1024,3)]
 fields=['set0','set1','intersection','rep','threads','elapsed_s','exit','correct','setup_ms_max','offline_ms_max','online_ms_max','setup_sent_total','offline_sent_total','online_sent_total','log']
 with (args.output/'runs.csv').open('w',newline='') as f:
  w=csv.DictWriter(f,fields);w.writeheader()
  for a,b,n in cases:
   for rep in range(args.repeats):
    log=args.output/f'{a}_{b}_{n}_{rep}.log';start=time.perf_counter()
    cmd=[str(binary),'--mode=0','--CR=1','--cache=1','--fairness=1',f'--set0={a}',f'--set1={b}',f'--interset={n}',f'--thread={args.threads}']
    try:
     r=subprocess.run(cmd,capture_output=True,text=True,timeout=args.timeout)
     t=r.stdout+r.stderr;code=r.returncode
    except subprocess.TimeoutExpired as e:
     t=(e.stdout or b'').decode(errors='replace')+(e.stderr or b'').decode(errors='replace')
     code=124
    log.write_text(t)
    observed={int(p):int(v) for p,v in re.findall(r'P([01]) result \(sum\):\s*(\d+)',t)}
    correct=code==0 and observed=={0:n,1:n}
    metrics={}
    for phase in ('setup','offline','online'):
     ts=[float(v) for v in re.findall(r'\[P[01]\] \(TIMER\) '+phase+r' need ([0-9.]+) ms',t)]
     bs=[int(v) for v in re.findall(r'\[P[01]\] \(COMM\)\s+'+phase+r' send bytes: (\d+)',t)]
     metrics[phase+'_ms_max']=max(ts) if ts else ''
     metrics[phase+'_sent_total']=sum(bs) if len(bs)==2 else ''
    w.writerow(dict(set0=a,set1=b,intersection=n,rep=rep,threads=args.threads,elapsed_s=time.perf_counter()-start,exit=code,correct=correct,log=log.name,**metrics));f.flush()
    print(a,b,n,rep,correct,flush=True)
if __name__=='__main__':main()
