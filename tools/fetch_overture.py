import sys,time,os,concurrent.futures as cf
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc
D=os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data')
W,S,E,N=5.0473,51.9935,5.1370,52.0644   # venster van common.py, in graden
f=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE'))
R='overturemaps-us-west-2/release/2026-12-16.0'
def one(path):
    for k in range(4):
        try:
            pf=pq.ParquetFile(f.open_input_file(path)); md=pf.metadata; idx={md.schema.column(i).path:i for i in range(md.num_columns)}
            out=[]
            for g in range(md.num_row_groups):
                r=md.row_group(g); s=lambda n:r.column(idx['bbox.'+n]).statistics
                if s('xmin').min<E and s('xmax').max>W and s('ymin').min<N and s('ymax').max>S:
                    t=pf.read_row_group(g); b=t['bbox']; x=lambda n:pc.struct_field(b,n)
                    m=pc.and_(pc.and_(pc.less(x('xmin'),E),pc.greater(x('xmax'),W)),pc.and_(pc.less(x('ymin'),N),pc.greater(x('ymax'),S)))
                    t=t.filter(m)
                    if t.num_rows: out.append(t)
            return out
        except Exception as e: err=e; time.sleep(2**k)
    raise err
for th,ty in [("buildings","building"),("buildings","building_part"),("transportation","segment"),("base","land_use"),("base","land"),("base","water"),("base","infrastructure"),("places","place"),("addresses","address")]:
    if os.path.exists(f'{D}/{ty}.parquet'): continue
    t0=time.time()
    try:
        fl=[i.path for i in f.get_file_info(fs.FileSelector(f'{R}/theme={th}/type={ty}')) if i.is_file]
        with cf.ThreadPoolExecutor(12) as ex: r=[t for o in ex.map(one,fl) for t in o]
        T=pa.concat_tables(r,promote_options='permissive'); pq.write_table(T,f'{D}/{ty}.parquet'); print(ty,len(fl),T.num_rows,round(time.time()-t0),flush=True)
    except Exception as e: print(ty,'ERR',str(e)[:400],flush=True)
