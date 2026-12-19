import os, sys
os.makedirs('build/raw',exist_ok=True), csv, io, zipfile, datetime, concurrent.futures as cf, urllib.request, time, json, random

RAW='build/raw'
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36','Accept':'*/*','Referer':'https://www.nseindia.com/'}

def get(url, tries=3):
    for i in range(tries):
        try:
            req=urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code==404: return None
            time.sleep(1+i)
        except Exception:
            time.sleep(1+i)
    return None

def weekdays(a,b):
    d=a
    while d<=b:
        if d.weekday()<5: yield d
        d+=datetime.timedelta(days=1)

def stage_cal():
    a=datetime.date(2024,1,1); b=datetime.date(2026,12,18)
    todo=[d for d in weekdays(a,b) if not os.path.exists(f'{RAW}/ind_{d}.txt')]
    print('calendar todo',len(todo)); sys.stdout.flush()
    def one(d):
        s=d.strftime('%d%m%Y')
        data=get(f'https://nsearchives.nseindia.com/content/indices/ind_close_all_{s}.csv')
        if not data: return (d,None)
        close=None
        for line in data.decode('utf-8','ignore').splitlines():
            if line.startswith('Nifty 50,'):
                parts=line.split(',')
                close=float(parts[5]); break
        return (d,close)
    with cf.ThreadPoolExecutor(16) as ex:
        for d,c in ex.map(one,todo):
            with open(f'{RAW}/ind_{d}.txt','w') as f: f.write('' if c is None else str(c))
    print('calendar done')

def stage_fo(budget):
    t0=time.time()
    sessions=[]
    for fn in sorted(os.listdir(RAW)):
        if fn.startswith('ind_'):
            d=fn[4:-4]
            if open(f'{RAW}/{fn}').read().strip(): sessions.append(d)
    todo=[d for d in sessions if not os.path.exists(f'{RAW}/fo_{d}.done')]
    print('fo todo',len(todo),'of',len(sessions)); sys.stdout.flush()
    out=open('build/nifty_options.csv','a')
    lock=__import__('threading').Lock()
    def one(d):
        if time.time()-t0>budget: return None
        dt=datetime.date.fromisoformat(d)
        new=f'https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_{dt:%Y%m%d}_F_0000.csv.zip'
        old=f'https://nsearchives.nseindia.com/content/historical/DERIVATIVES/{dt:%Y}/{dt:%b}/fo{dt:%d%b%Y}bhav.csv.zip'.upper().replace('/FO','/FO')
        data=get(new)
        rows=[]
        if data:
            z=zipfile.ZipFile(io.BytesIO(data))
            txt=z.read(z.namelist()[0]).decode('utf-8','ignore')
            rd=csv.DictReader(io.StringIO(txt))
            for r in rd:
                if r.get('FinInstrmTp')=='IDO' and r.get('TckrSymb')=='NIFTY':
                    rows.append((d,r['XpryDt'],r['StrkPric'],r['OptnTp'],r['SttlmPric'],r['ClsPric'],r['UndrlygPric'],r['NewBrdLotQty']))
        else:
            data=get(old)
            if not data: return d
            z=zipfile.ZipFile(io.BytesIO(data))
            txt=z.read(z.namelist()[0]).decode('utf-8','ignore')
            rd=csv.DictReader(io.StringIO(txt))
            for r in rd:
                if r.get('INSTRUMENT')=='OPTIDX' and r.get('SYMBOL')=='NIFTY':
                    ex=datetime.datetime.strptime(r['EXPIRY_DT'],'%d-%b-%Y').date().isoformat()
                    rows.append((d,ex,r['STRIKE_PR'],r['OPTION_TYP'],r['SETTLE_PR'],r['CLOSE'],'', ''))
        with lock:
            for row in rows: out.write(','.join(str(x) for x in row)+'\n')
            out.flush()
            open(f'{RAW}/fo_{d}.done','w').write('1')
        return d
    with cf.ThreadPoolExecutor(12) as ex:
        list(ex.map(one,todo))
    print('fo chunk done in',round(time.time()-t0,1))

if __name__=='__main__':
    if sys.argv[1]=='calendar': stage_cal()
    else: stage_fo(int(sys.argv[2]) if len(sys.argv)>2 else 100)
