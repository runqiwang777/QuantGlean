import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

// Checks that each language version of the skill and the Alpha Hypothesis Card
// still carries the core output fields. Each concept lists short markers per file
// (field labels or key phrases), not whole translated sentences, so wording can
// change freely as long as the marker stays. Every marker listed must be present.
//
// When you rename a field in one language, update its marker here and check the
// other three languages for the same change.

const root=new URL('../',import.meta.url);

const skillFields={
  'source locator':{
    'SKILL.md':['> Source:'],
    'SKILL_CN.md':['> 原文：'],
    'SKILL_JA.md':['> 出典：'],
    'SKILL_KO.md':['> 출처:'],
  },
  'evidence vs inference':{
    'SKILL.md':['Separate evidence from inference'],
    'SKILL_CN.md':['区分证据与推断'],
    'SKILL_JA.md':['根拠と推論を分け'],
    'SKILL_KO.md':['근거와 추론을 나누'],
  },
  limitations:{
    'SKILL.md':['### Strengths and Limitations'],
    'SKILL_CN.md':['### 优点与局限'],
    'SKILL_JA.md':['### 強みと限界'],
    'SKILL_KO.md':['### 강점과 한계'],
  },
  'unknown status':{
    'SKILL.md':['as unknown, not as passed'],
    'SKILL_CN.md':['标为未知'],
    'SKILL_JA.md':['「不明」'],
    'SKILL_KO.md':['“알 수 없음”'],
  },
  'validation status':{
    'SKILL.md':['Never claim that a reported result is verified'],
    'SKILL_CN.md':['不得声称某项结果已经得到验证'],
    'SKILL_JA.md':['検証済みと表現'],
    'SKILL_KO.md':['검증되었다고 표현'],
  },
};

const cardFields={
  'source locator':{
    'templates/alpha-hypothesis.md':['**Locator:**'],
    'templates/alpha-hypothesis_CN.md':['**定位：**'],
    'templates/alpha-hypothesis_JA.md':['**所在：**'],
    'templates/alpha-hypothesis_KO.md':['**위치:**'],
  },
  'evidence vs inference':{
    'templates/alpha-hypothesis.md':['**Source claim:**','**Analyst extension:**','**Evidence state:**'],
    'templates/alpha-hypothesis_CN.md':['**作者主张：**','**分析者扩展：**','**证据状态：**'],
    'templates/alpha-hypothesis_JA.md':['**著者の主張：**','**分析者の拡張：**','**根拠の状態：**'],
    'templates/alpha-hypothesis_KO.md':['**저자 주장:**','**분석자 확장:**','**근거 상태:**'],
  },
  limitations:{
    'templates/alpha-hypothesis.md':['**Applicability and failure conditions:**','**Unavailable details:**'],
    'templates/alpha-hypothesis_CN.md':['**适用与失效条件：**','**缺失细节：**'],
    'templates/alpha-hypothesis_JA.md':['**適用・失敗条件：**','**不足情報：**'],
    'templates/alpha-hypothesis_KO.md':['**적용·실패 조건:**','**부족한 정보:**'],
  },
  'unknown status':{
    'templates/alpha-hypothesis.md':['`Unknown`'],
    'templates/alpha-hypothesis_CN.md':['“未知”'],
    'templates/alpha-hypothesis_JA.md':['「不明」'],
    'templates/alpha-hypothesis_KO.md':['“알 수 없음”'],
  },
  'validation status':{
    'templates/alpha-hypothesis.md':['**Executed:**','Not run'],
    'templates/alpha-hypothesis_CN.md':['**是否执行：**','未运行'],
    'templates/alpha-hypothesis_JA.md':['**実行の有無：**','未実行'],
    'templates/alpha-hypothesis_KO.md':['**실행 여부:**','미실행'],
  },
};

// Regroup {concept: {file: markers}} as {file: [[concept, markers], ...]}.
function byFile(fields){
  const files=new Map();
  for(const [concept,perFile] of Object.entries(fields)){
    for(const [file,markers] of Object.entries(perFile)){
      if(!files.has(file))files.set(file,[]);
      files.get(file).push([concept,markers]);
    }
  }
  return files;
}

const expected=new Map([...byFile(skillFields),...byFile(cardFields)]);

test('every concept is mapped for all eight files',()=>{
  const files=[...expected.keys()];
  assert.equal(files.length,8,`Expected 8 files in the mapping, found: ${files.join(', ')}`);
  for(const fields of [skillFields,cardFields]){
    for(const [concept,perFile] of Object.entries(fields)){
      assert.equal(Object.keys(perFile).length,4,`Concept "${concept}" must list markers for all four languages`);
    }
  }
});

for(const [file,concepts] of expected){
  test(`${file} keeps the shared output fields`,async()=>{
    let text;
    try{
      text=await readFile(new URL(file,root),'utf8');
    }catch(error){
      if(error?.code==='ENOENT'){
        assert.fail(`Missing file: ${file}`);
      }
      throw error;
    }

    const missing=[];
    for(const [concept,markers] of concepts){
      for(const marker of markers){
        if(!text.includes(marker))missing.push(`  - ${concept}: expected to find ${JSON.stringify(marker)}`);
      }
    }
    assert.ok(missing.length===0,`${file} is missing shared fields:\n${missing.join('\n')}`);
  });
}
