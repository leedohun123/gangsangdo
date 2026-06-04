/* =====================================================================
 *  충북 청년 나침반 — 공공데이터 기반 Mock 데이터
 *  (서식6 1번: 제품 및 서비스 개요 기반 프로토타입)
 *
 *  실제 서비스에서는 아래 출처의 공공 API로 대체됩니다.
 *   - 상가(상권)정보 : 소상공인시장진흥공단 상권정보시스템(sg.sbiz.or.kr)
 *   - 유동인구       : 공공데이터포털(data.go.kr) / KT 빅데이터
 *   - 인구·통계      : 통계청 KOSIS(kosis.kr)
 *   - 창업·폐업현황   : 공공데이터포털 / 국세청·행안부
 *   - 대중교통       : 국가교통DB(ktdb.go.kr)
 *   - 부동산(임대료)  : 국토교통부 부동산현황 공개시스템(data.go.kr)
 * ===================================================================== */

/* 충북 11개 시·군 상권 지표
 * vacancy       : 공실률(%)            — 낮을수록 좋음(기회는 높을수록 많음)
 * foot          : 유동인구 지수(0~100) — 높을수록 좋음
 * competition   : 경쟁 밀집도(0~100)   — 낮을수록 좋음
 * survival      : 5년 생존율(%)        — 높을수록 좋음
 * rent          : 평균 임대료(만원/3.3㎡) — 낮을수록 비용 유리
 * access        : 대중교통 접근성(0~100) — 높을수록 좋음
 * population    : 인구(명)
 * pos           : 스타일라이즈드 지도 좌표(%)
 */
const REGIONS = [
  { id: "cheongju",   name: "청주시",   vacancy: 9.2,  foot: 92, competition: 88, survival: 62, rent: 18.5, access: 90, population: 849000, pos: { x: 31, y: 53 },
    note: "충북 최대 도시·유동인구 압도적. 경쟁이 치열해 차별화 입지 선정이 관건." },
  { id: "chungju",    name: "충주시",   vacancy: 12.4, foot: 71, competition: 64, survival: 58, rent: 12.0, access: 74, population: 209000, pos: { x: 60, y: 30 },
    note: "관광·산업 배후 수요. 중심 상권과 외곽 신도시 간 편차 큼." },
  { id: "jecheon",    name: "제천시",   vacancy: 14.1, foot: 63, competition: 55, survival: 55, rent: 10.5, access: 66, population: 130000, pos: { x: 72, y: 21 },
    note: "관광·요양 특화. 계절성(여름 성수기)이 뚜렷한 시장." },
  { id: "boeun",      name: "보은군",   vacancy: 18.7, foot: 41, competition: 33, survival: 51, rent: 6.8,  access: 48, population: 31000,  pos: { x: 50, y: 62 },
    note: "공실률 높아 임대 협상 유리. 관광(속리산) 연계 업종 기회." },
  { id: "okcheon",    name: "옥천군",   vacancy: 16.9, foot: 45, competition: 38, survival: 53, rent: 7.2,  access: 58, population: 50000,  pos: { x: 40, y: 72 },
    note: "대전 생활권 인접. 통근 수요·로컬 브랜드 가능성." },
  { id: "yeongdong",  name: "영동군",   vacancy: 19.8, foot: 38, competition: 29, survival: 49, rent: 6.2,  access: 52, population: 44000,  pos: { x: 56, y: 81 },
    note: "포도·와인 특산 연계 창업 적합. 저임대료가 강점." },
  { id: "jeungpyeong", name: "증평군",  vacancy: 13.2, foot: 57, competition: 49, survival: 56, rent: 8.9,  access: 61, population: 37000,  pos: { x: 45, y: 45 },
    note: "소규모지만 인구밀도·생활밀착 업종 안정적." },
  { id: "jincheon",   name: "진천군",   vacancy: 11.8, foot: 60, competition: 52, survival: 60, rent: 9.4,  access: 64, population: 86000,  pos: { x: 33, y: 40 },
    note: "혁신도시·산업단지 배후 청년 유입. 성장세 상권." },
  { id: "goesan",     name: "괴산군",   vacancy: 20.5, foot: 34, competition: 26, survival: 47, rent: 5.9,  access: 44, population: 36000,  pos: { x: 58, y: 49 },
    note: "유기농·관광 특화. 경쟁 적어 니치 업종에 유리." },
  { id: "eumseong",   name: "음성군",   vacancy: 12.9, foot: 58, competition: 51, survival: 57, rent: 8.6,  access: 60, population: 92000,  pos: { x: 42, y: 32 },
    note: "산업단지 다수·외국인 근로자 배후 수요 특징." },
  { id: "danyang",    name: "단양군",   vacancy: 17.3, foot: 49, competition: 35, survival: 52, rent: 7.0,  access: 50, population: 27000,  pos: { x: 82, y: 18 },
    note: "관광 핵심지(단양팔경). 계절·주말 집중형 관광 상권." },
];

/* 업종별 가중치 모델
 * 입지 적합도 = Σ(지표 정규화값 × 업종별 가중치)
 * 각 업종이 중요하게 보는 지표가 다르다는 점을 반영한 스코어링 모델.
 */
const INDUSTRIES = {
  cafe:    { label: "카페 · 디저트", icon: "☕", weights: { foot: 0.34, competition: 0.20, vacancy: 0.12, survival: 0.14, rent: 0.10, access: 0.10 },
             tip: "유동인구와 경쟁 밀집도가 매출을 좌우합니다." },
  food:    { label: "음식점 · 외식", icon: "🍲", weights: { foot: 0.30, survival: 0.22, competition: 0.16, rent: 0.14, vacancy: 0.08, access: 0.10 },
             tip: "생존율과 임대료 부담이 핵심 변수입니다." },
  retail:  { label: "편의점 · 소매", icon: "🛒", weights: { foot: 0.28, access: 0.22, competition: 0.18, survival: 0.14, vacancy: 0.08, rent: 0.10 },
             tip: "접근성과 배후 생활인구가 중요합니다." },
  beauty:  { label: "미용 · 뷰티",   icon: "💇", weights: { foot: 0.24, survival: 0.22, competition: 0.20, rent: 0.14, access: 0.12, vacancy: 0.08 },
             tip: "단골 기반 업종으로 생존율·재방문 입지가 유리합니다." },
  edu:     { label: "학원 · 교육",   icon: "📚", weights: { population: 0.0, access: 0.24, survival: 0.22, foot: 0.18, competition: 0.16, rent: 0.12, vacancy: 0.08 },
             tip: "통학 접근성과 배후 가구가 결정적입니다." },
  fitness: { label: "헬스 · 피트니스", icon: "🏋️", weights: { access: 0.24, vacancy: 0.20, rent: 0.18, foot: 0.16, survival: 0.12, competition: 0.10 },
             tip: "넓은 면적이 필요해 임대료·공실 기회가 중요합니다." },
};

/* 빈 점포(공실) 샘플 — 지도 핀 및 부동산 중개 연결에 사용 */
const VACANT_STORES = [
  { region: "cheongju", name: "성안길 1층 코너", area: 18, rent: 145, deposit: 2000, broker: "청주중앙공인", phone: "043-255-0000", suit: ["cafe", "beauty"] },
  { region: "cheongju", name: "충대로 대학가", area: 24, rent: 120, deposit: 1500, broker: "충대부동산", phone: "043-261-0000", suit: ["food", "cafe"] },
  { region: "chungju",  name: "성서동 중심상가", area: 30, rent: 95,  deposit: 1000, broker: "충주성서공인", phone: "043-848-0000", suit: ["food", "retail"] },
  { region: "jincheon", name: "혁신도시 상가 1F", area: 22, rent: 88,  deposit: 1200, broker: "진천혁신공인", phone: "043-535-0000", suit: ["cafe", "edu"] },
  { region: "jecheon",  name: "역전 관광상권", area: 26, rent: 70,  deposit: 800,  broker: "제천역전부동산", phone: "043-643-0000", suit: ["food", "retail"] },
  { region: "danyang",  name: "단양구경시장 인근", area: 20, rent: 65, deposit: 700, broker: "단양관광공인", phone: "043-422-0000", suit: ["cafe", "retail"] },
  { region: "boeun",    name: "속리산로 진입로", area: 28, rent: 48,  deposit: 500,  broker: "보은로컬공인", phone: "043-543-0000", suit: ["food", "fitness"] },
  { region: "yeongdong", name: "와인터널 인근", area: 25, rent: 45,  deposit: 500,  broker: "영동포도공인", phone: "043-744-0000", suit: ["cafe", "retail"] },
  { region: "eumseong", name: "산단 배후상가", area: 21, rent: 78,  deposit: 900,  broker: "음성산단부동산", phone: "043-872-0000", suit: ["food", "fitness"] },
];

/* 월별 계절성 지수(전 업종 평균 대비, 100=평균) — 대시보드용 */
const SEASONALITY = {
  cafe:    [82, 80, 95, 108, 115, 118, 122, 120, 110, 105, 92, 88],
  food:    [95, 92, 98, 102, 106, 104, 100, 99, 103, 108, 110, 118],
  retail:  [100, 96, 99, 101, 103, 105, 108, 107, 102, 101, 104, 112],
  beauty:  [90, 92, 100, 105, 108, 102, 98, 100, 104, 106, 110, 120],
  edu:     [88, 110, 120, 105, 98, 95, 102, 112, 108, 100, 96, 90],
  fitness: [130, 118, 112, 105, 98, 92, 88, 90, 100, 106, 104, 100],
};

/* 활용 공공데이터 출처(서식6 5페이지 표 기반) */
const DATA_SOURCES = [
  { name: "상가(상권)정보",  field: "상권·창업", freq: "상시(월 갱신)",   org: "소상공인시장진흥공단 상권정보시스템", url: "sg.sbiz.or.kr",  weight: "핵심" },
  { name: "유동인구 데이터", field: "인구·교통", freq: "상시(일 갱신)",   org: "공공데이터포털 / KT 빅데이터",        url: "data.go.kr",     weight: "핵심" },
  { name: "행정구역별 인구통계", field: "인구·통계", freq: "정기(분기)", org: "통계청 KOSIS",                       url: "kosis.kr",       weight: "보조" },
  { name: "창업·폐업 현황",  field: "창업·경제", freq: "정기(분기)",     org: "공공데이터포털 / 국세청·행안부",       url: "data.go.kr",     weight: "핵심" },
  { name: "대중교통 노선",   field: "교통",      freq: "정기(반기)",     org: "국가교통DB",                          url: "ktdb.go.kr",     weight: "보조" },
  { name: "건물·토지 현황",  field: "부동산",    freq: "정기(월 갱신)",   org: "국토교통부 부동산현황 공개시스템",     url: "data.go.kr",     weight: "보조" },
];
