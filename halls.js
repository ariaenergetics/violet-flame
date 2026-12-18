/* 26개 전용 명상홀. 명칭과 이미지 연결, 기본 조명 설정. */
const HALL_CATALOG=[
 ['대천사','raphael','라파엘','#42cf8c'],
 ['대천사','michael','미카엘','#4b89ff'],
 ['대천사','gabriel','가브리엘','#fff3c9'],
 ['대천사','uriel','우리엘','#ffbd54'],
 ['대천사','zadkiel','자드키엘','#b45bff'],
 ['대천사','metatron','메타트론','#c8c0ff'],
 ['아크투리안','arcturian-team','아크투리안 치유팀','#78b8ff'],
 ['아크투리안','arcturian-master','아크투리안 마스터','#6c8bff'],
 ['보살','avalokiteshvara','관세음보살','#f5eccc'],
 ['보살','ksitigarbha','지장보살','#e6a95a'],
 ['보살','manjushri','문수보살','#ffb85d'],
 ['보살','samantabhadra','보현보살','#f5bbc9'],
 ['보살','maitreya','미륵보살','#ffcf75'],
 ['보살','tara-21','21타라보살 통합','#76e5aa'],
 ['부처님','shakyamuni','석가모니불','#eac66b'],
 ['부처님','medicine-buddha','약사여래','#4276ff'],
 ['부처님','amitabha','아미타불','#ff827d'],
 ['부처님','vairocana','비로자나불','#fff3de'],
 ['상승마스터','saint-germain','세인트 저메인','#ac51f7'],
 ['상승마스터','jesus','예수','#fbd18a'],
 ['상승마스터','kuthumi','쿠투미','#e5bb75'],
 ['상승마스터','serapis-bey','세라피스 베이','#fff7dc'],
 ['상승마스터','padmasambhava','파드마삼바바','#ffb66c'],
 ['플레이아디안','pleiadian-team','플레이아디안 치유팀','#69e1d7'],
 ['시리안','sirian-team','시리안 치유팀','#55b9f8'],
 ['통합 에너지','central-crystal','중앙 수정체','#d7bcff']
].map(([group,id,name,color])=>({group,id,name,color,image:'/images/halls/'+id+'.jpg'}));
const HALL_GROUPS=[...new Set(HALL_CATALOG.map(x=>x.group))];
const HALL_VISIBILITY={all:'닉네임과 참석 인원 모두 표시',count:'참석 인원만 표시',none:'모두 숨기기'};
const HALL_EFFECTS=['가슴','양손','전신','상공','중앙 수정체'];
const HALL_SURROUNDS=['빛의 기둥','신성한 불꽃','빛의 구체','빛의 입자','신성기하학','없음'];
const getHall=id=>HALL_CATALOG.find(h=>h.id===id)||null;
function hallSettings(p){
 const hall=getHall(p?.session_config?.hall_id);
 if(!hall)return null;
 const v=p.session_config;
 return {hall,color:/^#[0-9a-f]{6}$/i.test(v.color)?v.color:hall.color,effect:HALL_EFFECTS.includes(v.effect)?v.effect:'가슴',strength:Number.isFinite(Number(v.strength))?Math.max(0,Math.min(100,Number(v.strength))):80,surround:HALL_SURROUNDS.includes(v.surround)?v.surround:'빛의 기둥'};
}
