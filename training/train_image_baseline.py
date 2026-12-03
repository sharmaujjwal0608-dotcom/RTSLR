"""Experimental CPU ISL benchmark. No signer-generalization claim or production promotion."""
import hashlib, io, json, time, zipfile
from pathlib import Path
import joblib
import numpy as np
from PIL import Image, ImageOps
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.ensemble import RandomForestClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'models' / 'experimental-image-v1'
OUT.mkdir(parents=True, exist_ok=True)
archive = ROOT / 'datasets/raw/dataset_ISL.zip'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == 'b6e253c70ee65d6cbd3805e6ed2a0656673bbf3e0684c6e9ea2011f3caa6fb78'
X, y, groups, sources, rejected = [], [], [], [], []
seen = set()
with zipfile.ZipFile(archive) as z:
    for name in sorted(z.namelist()):
        if not name.lower().endswith(('.jpg', '.jpeg', '.png')): continue
        try:
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(z.read(name)))).convert('L')
            digest = hashlib.sha256(im.tobytes() + str(im.size).encode()).hexdigest()
            if digest in seen: continue
            seen.add(digest)
            small = np.asarray(im.resize((8,8)), dtype=np.float32)
            group = np.packbits(small > small.mean()).tobytes().hex()
            v = np.asarray(im.resize((32,32)), dtype=np.float32).ravel()/255
            X.append(v); y.append(name.split('/')[0].upper()); groups.append(group); sources.append(name)
        except Exception as e: rejected.append({'source':name,'error':str(e)})
X, y, groups = np.array(X), np.array(y), np.array(groups)
trainval, test = next(StratifiedGroupKFold(7,shuffle=True,random_state=42).split(X,y,groups))
tr, va = next(StratifiedGroupKFold(6,shuffle=True,random_state=43).split(X[trainval],y[trainval],groups[trainval]))
train, val = trainval[tr], trainval[va]
assert not (set(groups[train]) & set(groups[test]) or set(groups[val]) & set(groups[test]) or set(groups[train]) & set(groups[val]))
splits = {k:[sources[i] for i in ids] for k,ids in [('train',train),('validation',val),('test',test)]}
(OUT/'splits.json').write_text(json.dumps(splits,indent=2))
models = {'random_forest':RandomForestClassifier(n_estimators=120,n_jobs=2,random_state=42,class_weight='balanced'), 'knn':KNeighborsClassifier(5,n_jobs=2), 'svm':SVC(C=10,kernel='rbf',class_weight='balanced')}
results=[]
for name,model in models.items():
    start=time.perf_counter(); model.fit(X[train],y[train]); seconds=time.perf_counter()-start
    score=accuracy_score(y[val],model.predict(X[val]))
    joblib.dump(model,OUT/(name+'.joblib'))
    results.append({'name':name,'validation_accuracy':score,'training_seconds':seconds})
    print(results[-1],flush=True)
    (OUT/'candidates.json').write_text(json.dumps(results,indent=2))
best=max(results,key=lambda r:r['validation_accuracy'])['name']; model=models[best]
start=time.perf_counter(); pred=model.predict(X[test]); latency=(time.perf_counter()-start)*1000/len(test)
report={'kind':'experimental_isl_image_baseline','validated':False,'dataset':'ayesha-hannure/Indian-Sign-Language-dataset','license':'Apache-2.0','archive_sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'unique_decoded_images':len(y),'classes':sorted(set(y)),'split_counts':{k:len(v) for k,v in splits.items()},'protocol':'decoded exact deduplication; equal 8x8 average-hash groups kept together; signer IDs unavailable','limitations':['Augmentation families may cross splits despite average-hash grouping.','Not signer independent.','No webcam, hand-count or unknown-sign evaluation.','32x32 grayscale image baseline is not compatible with the browser landmark classifier.'],'candidates':results,'best_model':best,'test_accuracy':accuracy_score(y[test],pred),'classification_report':classification_report(y[test],pred,output_dict=True,zero_division=0),'confusion_matrix':confusion_matrix(y[test],pred,labels=sorted(set(y))).tolist(),'batch_prediction_ms_per_image':latency,'model_bytes':(OUT/(best+'.joblib')).stat().st_size,'rejected':rejected}
(OUT/'report.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:report[k] for k in ['best_model','test_accuracy','split_counts','unique_decoded_images','batch_prediction_ms_per_image','model_bytes']},indent=2),flush=True)
