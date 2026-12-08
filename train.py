import argparse, json, re
from pathlib import Path
import pandas as pd
import numpy as np
import joblib
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler, LabelEncoder
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from imblearn.pipeline import Pipeline as BalancedPipeline
from imblearn.over_sampling import RandomOverSampler
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, StackingClassifier, AdaBoostClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score, balanced_accuracy_score
from xgboost import XGBClassifier

FEATURES = ['Port Number','Received Packets','Received Bytes','Sent Bytes','Sent Packets','Port alive Duration (S)','Delta Received Packets','Delta Received Bytes','Delta Sent Bytes','Delta Sent Packets','Delta Port alive Duration (S)','Connection Point','Total Load Rate','Total Load Latest','Unknown Load Rate','Unknown Load Latest','Latest bytes counter','Active Flow Entries','Packets Looked Up','Packets Matched']
CLASSES = ['Blackhole','Diversion','Normal','Overflow','PortScan','TCP-SYN']
def key(s): return re.sub(r'[^a-z0-9]', '', str(s).lower())
def load(path):
    df = pd.read_csv(path)
    lookup = {key(c): c for c in df.columns}
    missing = [c for c in FEATURES+['Label'] if key(c) not in lookup]
    if missing: raise ValueError(f'Missing columns: {missing}. Available: {list(df.columns)}')
    df = df[[lookup[key(c)] for c in FEATURES+['Label']]].copy()
    df.columns = FEATURES+['Label']
    mapping = {key(c):c for c in CLASSES}
    labels = df.Label.map(key).map(mapping)
    if labels.isna().any(): raise ValueError(f'Unexpected labels: {df.Label[labels.isna()].unique()}')
    df.Label = labels
    for c in FEATURES[1:]: df[c] = pd.to_numeric(df[c], errors='raise').replace([np.inf,-np.inf],np.nan)
    df[FEATURES[0]] = df[FEATURES[0]].map(lambda v: str(v) if pd.notna(v) else np.nan)
    df = df.drop_duplicates()
    # Remove identical feature vectors with conflicting labels to avoid ambiguous examples.
    conflicts = df.groupby(FEATURES,dropna=False).Label.transform('nunique') > 1
    df = df.loc[~conflicts].copy()
    if set(df.Label) != set(CLASSES): raise ValueError('All six classes are required')
    return df

def pipeline(model):
    pre = ColumnTransformer([('numeric',Pipeline([('impute',SimpleImputer(strategy='median')),('scale',StandardScaler())]),FEATURES[1:]),('port',Pipeline([('impute',SimpleImputer(strategy='most_frequent')),('encode',OneHotEncoder(handle_unknown='ignore',sparse_output=False))]),FEATURES[:1])])
    return BalancedPipeline([('preprocess',pre),('balance',RandomOverSampler(random_state=42)),('model',model)])

def main():
    p=argparse.ArgumentParser(); p.add_argument('csv'); p.add_argument('--output',default='models'); args=p.parse_args()
    df=load(args.csv); print(df.Label.value_counts().to_string())
    enc=LabelEncoder(); y=enc.fit_transform(df.Label); X=df[FEATURES]
    Xtr,Xte,ytr,yte=train_test_split(X,y,test_size=.30,stratify=y,random_state=42)
    if min(np.bincount(ytr))<5: raise ValueError('Need at least five training examples per class for stacking')
    base=[('rf',pipeline(RandomForestClassifier(n_estimators=100,n_jobs=2,random_state=42))),('gb',pipeline(GradientBoostingClassifier(n_estimators=100,random_state=42))),('xgb',pipeline(XGBClassifier(n_estimators=100,n_jobs=2,random_state=42,eval_metric='mlogloss')))]
    models=dict(base); models['ada']=pipeline(AdaBoostClassifier(n_estimators=100,random_state=42)); models['stack']=StackingClassifier(estimators=base,final_estimator=LogisticRegression(max_iter=2000),cv=StratifiedKFold(5,shuffle=True,random_state=42),stack_method='predict_proba',n_jobs=1)
    out=Path(args.output); out.mkdir(parents=True,exist_ok=True)
    results={'rows':len(df),'class_counts':df.Label.value_counts().to_dict(),'train_rows':len(Xtr),'test_rows':len(Xte),'classes':enc.classes_.tolist(),'evaluation':'stratified row holdout; not an independent switch or time holdout','models':{}}
    for name,model in models.items():
        print('Training',name,flush=True); model.fit(Xtr,ytr); pred=model.predict(Xte)
        results['models'][name]={'accuracy':accuracy_score(yte,pred),'balanced_accuracy':balanced_accuracy_score(yte,pred),'report':classification_report(yte,pred,labels=range(6),target_names=enc.classes_,output_dict=True,zero_division=0),'confusion_matrix':confusion_matrix(yte,pred,labels=range(6)).tolist()}
        joblib.dump({'model':model,'classes':enc.classes_.tolist(),'features':FEATURES},out/f'{name}.joblib',compress=3)
        (out/'metrics.json').write_text(json.dumps(results,indent=2)); print(name,results['models'][name]['accuracy'],flush=True)
if __name__=='__main__': main()
