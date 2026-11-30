const calendar = document.querySelector('#contributionGrid');
const yearSelect = document.querySelector('#contributionYear');
const contributionTotal = document.querySelector('#contributionTotal');

// [커밋 달력] GitHub 공개 기여 기록을 받아와서 칸마다 색으로 표시
const GITHUB_USER = 'subinlu22';
const contributionLabel = document.querySelector('#contributionLabel');
const contributionNote = document.querySelector('#contributionNote');

async function drawCalendar(year) {
  if (!calendar) return;
  calendar.replaceChildren();
  contributionTotal.textContent = '…';
  try {
    // 공개 기여 기록을 JSON으로 돌려주는 무료 API (GitHub 프로필 잔디와 같은 데이터)
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${GITHUB_USER}?y=${year}`);
    if (!res.ok) throw new Error('응답 실패');
    const data = await res.json();
    const days = data.contributions || [];
    // 1월 1일이 무슨 요일인지에 맞춰 앞을 빈칸으로 채움 (일요일이 맨 위 줄)
    const firstDay = days.length ? new Date(days[0].date + 'T00:00:00').getDay() : 0;
    for (let i = 0; i < firstDay; i += 1) {
      const blank = document.createElement('span');
      blank.className = 'day empty';
      calendar.append(blank);
    }
    days.forEach(d => {
      const cell = document.createElement('span');
      cell.className = 'day level-' + d.level;
      cell.title = `${d.date} · ${d.count} contributions`;
      calendar.append(cell);
    });
    const total = (data.total && data.total[year]) ?? days.reduce((sum, d) => sum + d.count, 0);
    contributionTotal.textContent = total;
    contributionLabel.textContent = `contributions in ${year}`;
  } catch (error) {
    // 불러오기 실패해도 페이지는 그대로, 안내만 바꿈
    contributionTotal.textContent = '—';
    calendar.replaceChildren();
    for (let i = 0; i < 53 * 7; i += 1) {           // 빈 칸이라도 모양은 유지
      const cell = document.createElement('span');
      cell.className = 'day level-0';
      calendar.append(cell);
    }
    contributionLabel.textContent = '기록을 불러오지 못했습니다';
    contributionNote.innerHTML = '<a href="https://github.com/subinlu22" target="_blank" rel="noopener">GitHub 프로필</a>에서 직접 확인할 수 있습니다.';
  }
}
yearSelect?.addEventListener('change', event => drawCalendar(event.target.value));
drawCalendar(yearSelect?.value || new Date().getFullYear());

const canvas = document.querySelector('#polygonModel');
const context = canvas?.getContext('2d');
if (canvas && context) {
  const golden = (1 + Math.sqrt(5)) / 2;
  const normalize = point => {
    const length = Math.hypot(point[0], point[1], point[2]);
    return [point[0]/length, point[1]/length, point[2]/length];
  };
  let vertices = [
    [-1,golden,0],[1,golden,0],[-1,-golden,0],[1,-golden,0],
    [0,-1,golden],[0,1,golden],[0,-1,-golden],[0,1,-golden],
    [golden,0,-1],[golden,0,1],[-golden,0,-1],[-golden,0,1]
  ].map(normalize);
  let faces = [
    [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
    [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
    [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]
  ];
  const midpointCache = new Map();
  const midpoint = (a,b) => {
    const key = a < b ? String(a) + '-' + String(b) : String(b) + '-' + String(a);
    if (midpointCache.has(key)) return midpointCache.get(key);
    const point = normalize(vertices[a].map((value,index) => value + vertices[b][index]));
    const index = vertices.push(point) - 1;
    midpointCache.set(key,index);
    return index;
  };
  const refined = [];
  faces.forEach(([a,b,c]) => {
    const ab=midpoint(a,b), bc=midpoint(b,c), ca=midpoint(c,a);
    refined.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);
  });
  faces=refined;
  vertices=vertices.map(([x,y,z]) => {
    const bump=1+0.055*Math.sin(x*7+y*4-z*5);
    return [x*bump,y*bump,z*bump];
  });

  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover=matchMedia('(hover: hover) and (pointer: fine)').matches;
  let targetX=0,targetY=0,pointerX=0,pointerY=0;
  const stage=canvas.closest('.hero-stage');
  if(canHover&&!reducedMotion&&stage){
    stage.addEventListener('pointermove',event=>{
      const bounds=stage.getBoundingClientRect();
      targetX=Math.max(-1,Math.min(1,((event.clientX-bounds.left)/bounds.width-.5)*2));
      targetY=Math.max(-1,Math.min(1,((event.clientY-bounds.top)/bounds.height-.5)*2));
    });
    stage.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
  }
  let width=0,height=0,frame=0;
  function resizeCanvas(){
    const bounds=canvas.getBoundingClientRect();
    const ratio=Math.min(devicePixelRatio||1,2);
    width=bounds.width;height=bounds.height;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    context.setTransform(ratio,0,0,ratio,0,0);
  }
  function render(now){
    context.clearRect(0,0,width,height);
    pointerX+=(targetX-pointerX)*0.055;
    pointerY+=(targetY-pointerY)*0.055;
    const time=reducedMotion?0.8:now*0.00022;
    const ay=time+pointerX*0.68,ax=0.28+Math.sin(time*0.67)*0.14+pointerY*0.36,az=Math.sin(time*0.37)*0.1+pointerX*0.1;
    const points=vertices.map(([x,y,z])=>{
      const x1=x*Math.cos(ay)-z*Math.sin(ay);
      const z1=x*Math.sin(ay)+z*Math.cos(ay);
      const y2=y*Math.cos(ax)-z1*Math.sin(ax);
      const z2=y*Math.sin(ax)+z1*Math.cos(ax);
      const x3=x1*Math.cos(az)-y2*Math.sin(az);
      const y3=x1*Math.sin(az)+y2*Math.cos(az);
      const depth=z2+3.3;
      const scale=Math.min(width,height)*0.42/depth;
      return {x:width/2+x3*scale,y:height/2-y3*scale,z:z2,p:[x3,y3,z2]};
    });
    const light=normalize([-0.45+pointerX*0.55,0.65-pointerY*0.32,1]);
    const visibleFaces=faces.map(face=>{
      const a=points[face[0]].p,b=points[face[1]].p,c=points[face[2]].p;
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      const normal=normalize([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
      const center=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
      const facing=normal[0]*center[0]+normal[1]*center[1]+normal[2]*center[2];
      const shade=Math.max(0,normal[0]*light[0]+normal[1]*light[1]+normal[2]*light[2]);
      return {face,centerZ:center[2],facing,shade};
    }).filter(item=>item.facing>0).sort((a,b)=>a.centerZ-b.centerZ);
    visibleFaces.forEach(({face,shade})=>{
      context.beginPath();
      face.forEach((index,pointIndex)=>{
        const point=points[index];
        if(pointIndex===0)context.moveTo(point.x,point.y);else context.lineTo(point.x,point.y);
      });
      context.closePath();
      context.fillStyle='rgba(91,169,226,'+(0.16+shade*0.43)+')';
      context.strokeStyle='rgba(198,229,255,'+(0.2+shade*0.45)+')';
      context.lineWidth=.7;
      context.fill();context.stroke();
    });
    points.filter(point=>point.z>-.05).forEach(point=>{
      context.beginPath();context.arc(point.x,point.y,1.25,0,Math.PI*2);
      context.fillStyle='rgba(223,243,255,.8)';context.fill();
    });
    if(!reducedMotion)frame=requestAnimationFrame(render);
  }
  resizeCanvas();render(0);
  addEventListener('resize',()=>{cancelAnimationFrame(frame);resizeCanvas();render(0);});
}

const finePointer=matchMedia('(hover: hover) and (pointer: fine)').matches;
const motionAllowed=!matchMedia('(prefers-reduced-motion: reduce)').matches;
if(finePointer&&motionAllowed){
  document.querySelectorAll('.glass-project').forEach(card=>{
    card.addEventListener('pointermove',event=>{
      const bounds=card.getBoundingClientRect();
      const x=(event.clientX-bounds.left)/bounds.width;
      const y=(event.clientY-bounds.top)/bounds.height;
      const tiltX=(x-.5)*3.2;
      const tiltY=(.5-y)*3.2;
      card.style.setProperty('--pointer-x',(x*100)+'%');
      card.style.setProperty('--pointer-y',(y*100)+'%');
      card.style.transform='perspective(950px) rotateX('+tiltY+'deg) rotateY('+tiltX+'deg) translateY(-2px)';
    });
    card.addEventListener('pointerleave',()=>{
      card.style.removeProperty('transform');
      card.style.setProperty('--pointer-x','50%');
      card.style.setProperty('--pointer-y','50%');
    });
  });
}


// ── [3D Works] 타일을 누르면 작업을 크게 보여주는 창 ──
// 타일 속성: data-render(렌더 이미지), data-wire(와이어프레임, 있으면 비교 슬라이더),
//           data-extra(추가 이미지, 쉼표로 구분), data-thumb(타일에 보일 작은 이미지)
const workViewer = document.querySelector('#workViewer');
const workMedia = document.querySelector('#workMedia');
const workCaption = document.querySelector('#workCaption');

// 이미지 태그 하나 만드는 도우미
function makeImage(src, alt) {
  const img = document.createElement('img');
  img.src = src; img.alt = alt; img.decoding = 'async';
  return img;
}

// 영상 파일이면 video, 아니면 img
function makeMedia(src, alt) {
  if (/\.(mp4|webm)$/i.test(src)) {
    const video = document.createElement('video');
    video.src = src; video.controls = true; video.autoplay = true; video.muted = true; video.loop = true; video.playsInline = true;
    return video;
  }
  return makeImage(src, alt);
}

// [비교 슬라이더] 렌더 위에 와이어를 겹치고, 막대 위치만큼 와이어를 잘라서 보여줌
// sideLabels: 양쪽 라벨 (기본 Render/Wireframe, 예: "Before/After")
function makeCompare(renderSrc, wireSrc, title, sideLabels = 'Render/Wireframe') {
  const box = document.createElement('div');
  box.className = 'compare';
  const base = makeImage(renderSrc, title + ' 렌더링');
  const top = makeImage(wireSrc, title + ' 와이어프레임');
  top.className = 'compare-top';
  const line = document.createElement('span');
  line.className = 'compare-line';
  const range = document.createElement('input');   // 손가락/마우스로 끄는 투명한 막대
  range.type = 'range'; range.min = 0; range.max = 100; range.value = 50;
  range.className = 'compare-range';
  const [leftLabel, rightLabel] = (sideLabels || 'Render/Wireframe').split('/');
  range.setAttribute('aria-label', `${leftLabel}와 ${rightLabel} 비교`);
  const labels = document.createElement('div');
  labels.className = 'compare-labels';
  labels.innerHTML = `<span>${leftLabel}</span><span>${rightLabel}</span>`;
  // 막대 값(0~100)에 맞춰 와이어 이미지의 왼쪽을 잘라냄 → 왼쪽은 렌더, 오른쪽은 와이어
  const update = () => {
    top.style.clipPath = `inset(0 0 0 ${range.value}%)`;
    line.style.left = range.value + '%';
  };
  range.addEventListener('input', update);
  update();
  box.append(base, top, line, labels, range);
  return box;
}

// [프로젝트 소개 글] README 내용을 크게 보기 창에 보여줌 (제목이 같은 카드에 자동으로 붙음)
// summary=한 줄 소개 / features=핵심 기능 / solved=[문제, 해결] 목록
const PROJECT_INFO = {
  'Industrial Camera Inspection': {
    summary: 'Hikrobot 산업용 카메라로 컨베이어 위 뚜껑의 색(화이트·파랑·빨강)과 숫자(1·2·3)를 실시간으로 인식해 양품/불량을 판정하고 카운트합니다. 결과는 UDP로 Unity 디지털트윈에 전송됩니다.',
    features: ['배경 학습(MOG2)으로 벨트 무늬를 걸러내고 뚜껑 위치 검출', 'HSV 색 판정 + CNN(PyTorch → ONNX) 숫자 인식, 검증 정확도 99.3%', '같은 결과가 3프레임 연속 나오면 카운트 확정, 검사 로그 CSV 저장', '벨트 이동 중 인식, 4cm 간격으로 연달아 올려도 카운트 누락 없음', '배경 학습 저장/불러오기로 시작 시간 약 200초 → 몇 초'],
    solved: [['벨트 반사광이 뚜껑으로 오인됨', '배경 학습 + 원형도 필터 + 레일 반사를 물리적으로 차폐'], ['글리터 뚜껑만 숫자 오인식', '색 거리 계산 전에 블러, 학습·추론 전처리를 똑같이 맞춰 재학습'], ['연달아 올리면 카운트 누락', '위치가 뒤로 점프하면 새 뚜껑으로 보고 잠금 해제'], ['패턴매칭(Hu Moments)으로는 같은 숫자도 값이 흔들림', '글리터 재질이라 색마다 마스크 노이즈가 다름 → CNN 학습으로 전환(445장 → 748장), ONNX로 변환해 C#에서 추론'], ['정지 상태는 되는데 벨트가 움직이면 인식 실패', '노출 50ms에서 모션블러로 원형이 무너짐 → MVS에서 실시간으로 보며 노출·게인을 실측값으로 고정'], ['배경 학습을 짧게 하면 오히려 노이즈가 늘어남', '반복되는 벨트 무늬를 다 익히지 못함 → 벨트가 여러 바퀴 돌 때까지 학습, 시작/종료를 버튼으로 조절'], ['조명을 바꾼 뒤 데이터 증강만으로는 오인식이 줄지 않음', '증강 이미지와 새 조명의 실제 분포가 다름 → 부족한 조합을 새 조명에서 다시 촬영해 재학습'], ['빨강 뚜껑이 판정불가로 나옴', '실제 빨강 뚜껑은 구릿빛에 가까워 Hue가 40 근처 → 실측 기준으로 빨강 범위를 25 → 45로 확장'], ['켤 때마다 배경 학습에 약 200초', 'MOG2는 학습 상태를 저장할 수 없음 → 학습 중 장면을 0.5초마다 저장했다가 다음 실행 때 다시 학습 (몇 초)']],
  },
  'Camera Digital Twin': {
    summary: '카메라 프로그램의 판정 결과를 UDP로 받아 Unity 벨트 위에 같은 색·숫자의 뚜껑을 실시간으로 재현하는 디지털트윈입니다. 벨트·카메라·링라이트·뚜껑은 Maya로 직접 모델링했습니다.',
    features: ['UDP 수신 → 같은 뚜껑을 복제해 벨트 위로 이동, 끝에서 낙하', '글래스 대시보드: 총 검사·양품/불량·색상별·숫자별 통계', '판정 순간 화면 테두리 빛 (양품 초록 / 불량 빨강)', 'SO-101 로봇팔 URDF 가져오기 + 관절 테스트 → SO-101 Robot Arm Simulator로 이어짐'],
    solved: [['수신 스레드에서 Unity 오브젝트를 만지면 에러', '수신은 별도 스레드, 처리는 큐에 넣어 Update에서'], ['벨트 위 물리 이동이 매번 달라짐', '벨트 위는 위치를 직접 옮기고 낙하에만 물리 사용'], ['로봇팔 URDF 가져오면 메시가 끊김', '충돌 블록만 뺀 visual 전용 URDF로 우회']],
  },
  'SO-101 Robot Arm Simulator': {
    summary: '실습실에 로봇팔은 1대, 학생은 여럿이라 모두가 같은 실습을 하도록 만든 학습용 시뮬레이터입니다. 실물 로봇팔(SO-ARM101)과 똑같이 움직이는 Unity 로봇팔로 로봇 없이 연습하고, 저장한 동작을 실물 팔로워 팔로 그대로 재현합니다. 빌드 exe 하나로 실행되며, 개인 프로젝트로 2026년 10~11월에 1차 완성했습니다.',
    features: ['실물 → Unity 미러링: 리더 팔 6관절·그리퍼를 30Hz UDP로 (40초 1,200개 수신, 손실 0)', 'Unity → 실물: 관절 슬라이더·자세 재생을 팔로워 팔이 따라 함 — 안전 범위·속도 제한·0.3초 끊김 정지·비상 정지', '자세 저장·순서대로 재생으로 뚜껑 집어 컨베이어에 올리기 (Unity 연습 → 실물 재현)', '로봇 없이 연습 모드, 연속 동작 녹화·절반 속도 재생', '렌더 룩 콘솔: 조명·부위 재질을 따로 뜨는 창에서 골라 실시간 반영', '두 버전: 리얼타임(Built-in · 실습용) / 포토리얼(HDRP 경로 추적 · 사진·영상용)'],
    solved: [['수신 간격이 들쭉날쭉해 Unity 팔이 끊겨 보임 (끊김 40%)', '받은 각도 사이를 보간 → 끊김 0.2%'], ['6관절을 한꺼번에 옮기면 집게가 벨트를 밂', '관절마다 도착 시간이 달라 중간 자세가 낮아짐 → 위로 들기 → 어깨 회전 → 내려가기 순서로'], ['재생한 집게가 뚜껑을 놓침', '막혀서 멈춘 실제 각도로 재생하면 서보 힘이 0 → 집게는 보낸 명령 각도로 저장'], ['재질·조명 숫자를 계속 고쳐도 실사처럼 안 나옴', 'Built-in / HDRP 실시간 / HDRP 경로 추적을 같은 모델로 비교 → 파이프라인 한계 확인, 리얼타임·포토리얼 두 버전으로 분리'], ['Unity 조종을 켜는 순간 팔이 ㄱ자로 튐', '슬라이더 기본값이 0° → 켤 때 지금 목표 각도를 슬라이더에 먼저 넣음'], ['손가락 사이에 뚜껑이 안 들어감', '볼록 충돌 모양이 손가락 사이를 막음 → 손가락 크기의 얇은 상자 충돌체로 교체'], ['HDRP 경로 추적 누적 중 Unity가 꺼짐', '수백 장을 한 번에 그려 그래픽카드 시간 초과 → 4장씩 나눠 그리고, 찍는 동안 일시정지'], ['HDRP로 옮긴 뒤 금속이 회색 플라스틱처럼 보임', '변환 때 금속값이 낮아짐(0.55 → 0.27) → 금속 부위만 값 복원 + 화면 밖 반사판']],
  },
  'Unity Look Preset Tool': {
    summary: '웹 커피머신 학습 시뮬레이터(three.js)는 동작은 실제 장비와 같지만 화면은 실제 매장과 거리가 멀었습니다. 모델과 시뮬레이션은 그대로 두고 조명·재질·색감·더티만 갈아끼우는 Unity 에디터 툴을 만들었습니다. 레퍼런스 사진 한 장으로 프리셋을 반자동 생성하고, 만든 룩을 동작 중인 웹 시뮬레이터에 실시간으로 적용합니다.',
    features: ['Look Preset: 조명·HDRI·재질·포스트·배경 소품을 파일 하나로, 끄면 원본 100% 복원 (원본 재질·씬 무수정)', 'Reference Matcher: 사진에 영역 지정 → 색 추출 → 재질 생성 → 톤 자동 보정 (오차 0.80 → 0.03)', '레트로 디테일 절차 생성: 얼룩·흘러내림·페인트 벗겨짐, 스티커·포스터, 접지 그림자', 'Unity → three.js 룩 파이프라인 + Live Link: 값을 고치면 1~2초 안에 시뮬레이터에 반영', 'Look Rules: 반사율 범위·재질 표준값·톤 보정 범위로 프리셋끼리 일관된 실사 기준'],
    solved: [['서로 다른 엔진(Unity / three.js)에서 같은 재질 찾기', 'glb의 노드→메시→재질 번호로 양쪽을 연결, 34개 색 비교로 검증'], ['플레이 화면만 그림자가 컴컴함', '장면 크기(0.8m)에 비해 과한 AO를 찾아 세기·두께 조정'], ['사진 속 색에 조명이 섞여 하얗게 뜸', '알베도를 실제 반사율 범위로 제한 + 톤 보정 범위 제한'], ['웹이 Unity보다 훨씬 밝게 나옴', '같은 앵글에서 영역별 밝기를 측정해 보정값 산출, 룩별 미세 보정']],
  },
  'Product Render Studio': {
    summary: 'Unity 장면 안에 묶여 있던 렌더 프리셋(조명·재질 레시피)을 다른 모델에도 쓰도록 분리한 독립 실행형 툴입니다. 3D 모델을 넣으면 부위별 재질과 스튜디오 룩을 입혀 제품 사진 같은 PNG를 뽑습니다. 라이팅을 모르는 사람도 카드만 고르면 되고, 숫자는 재질 작업대에서 허용 범위 안에서만 조정합니다.',
    features: ['GLB/glTF 실행 중 불러오기 → 크기·중심 정규화, 자동 프레이밍 (3/4 정면·낮은 옆·클로즈업)', '부위 연결표(.parts.json)로 켤 때 바로 부위별 재질 적용', '룩 프리셋 JSON: 소프트박스 조명·HDRI 반사·휜 배경지·접지 그림자·후처리', '재질 작업대: 재질 공 끌어놓기, 허용 범위 슬라이더, 원본/기본/커스텀, 내 재질 저장', 'UI Toolkit 유리 패널(실제 흐림)·밝은/어두운 테마 — HTML 시안 먼저 만들고 같은 값으로 옮김', '빌드 후에도 JSON·텍스처·HDRI 파일만 넣으면 카드가 늘어남 · 렌더 PNG 1920×1080'],
    solved: [['빌드 exe에서만 모델이 안 나옴 (편집기는 정상)', '셰이더를 이름으로만 찾아 빌드 때 빠짐 → 빌드 스크립트가 항상 포함 목록에 넣고 빌드'], ['재질 미리보기 구가 하얗게 날아감', 'UI 처리 도중 찍으면 후처리가 빠짐 → 화면 밖 렌더를 프레임 끝에서만'], ['모델마다 크기가 달라 조명 거리가 안 맞음', '불러올 때 가장 긴 변을 룩의 기준 크기로 정규화']],
  },
  'Dopamine': {
    summary: '일기·사진·음성·영상을 입력하면 AI가 가사, 음악, 앨범 커버를 만들어주는 감정 기록 서비스입니다. 생성형 AI ICT 공모전 출품작이고, 2인 팀에서 AI 파이프라인과 백엔드를 맡았습니다.',
    features: ['장르·악기·길이를 고르면 길이를 반영해 가사 생성 (Gemini)', '완성곡 2개(Ver.1 / Ver.2)를 만들어 마음에 드는 쪽 선택 (ACE-Step)', '앨범 커버: 기본 그라데이션 + AI 커버 생성 (SDXL-Turbo, 스타일 5종)', '앨범 커버 위에 가사 오버레이'],
    solved: [['노래+커버를 같이 생성하면 타임아웃', 'SDXL을 별도 프로세스로 분리, 끝나면 종료해 GPU 메모리 반환'], ['미리듣기와 풀버전 멜로디가 다름', '처음부터 풀버전 2곡을 생성하는 방식으로 변경'], ['인트로가 30초씩 늘어짐', '옵션 선택 → 가사 생성 순서로 바꿔 노래 길이를 가사에 반영'], ['남자 그룹을 골랐는데 여자 목소리가 나옴', '프론트(남성 그룹)와 백엔드(남자 그룹)의 이름이 달랐음 → 이름 통일'], ['레퍼런스 음악이 백엔드로 전달되지 않음', '파일 선택 UI만 있고 요청에는 빠져 있었음 → multipart/form-data로 전환']],
  },
  'Memorium': {
    summary: '치매 어르신의 기억을 돕는 라즈베리파이 기반 AI 스마트 액자입니다. 임베디드 소프트웨어 경진대회 자유공모 부문에 1인으로 출품했습니다. "틀림을 드러내지 않는 UI"가 설계 원칙입니다.',
    features: ['사진·영상 슬라이드쇼 + 음성 안내, 복약 알림', '표정 분석(DeepFace)으로 기억 인지 반응 확인', '가족이 사진·설정을 관리하는 웹 설정 페이지', '오답·반복 상황에서도 빨간색·X·경고음 없이 공감 먼저 반응'],
    solved: [['Hailo 모듈이 인식되지 않음', 'M.2 HAT+는 PCIe 수동 활성화 필요 → config.txt에 dtparam=pciex1'], ['학교 네트워크에서 SSH/SCP 불가', '모니터 직결로 작업하고 데이터는 클라우드를 거쳐 이전'], ['라즈베리파이에서 실시간 프레임 저하', '개선 전/후 동작은 위 영상에서 확인']],
  },
  'Hand Block': {
    summary: '웹캠으로 손을 인식해 Unity 속 블록을 집고, 옮기고, 던지고, 쌓을 수 있게 만들었습니다. 웹캠 → Python(MediaPipe 손 인식) → UDP → Unity 순서로 동작합니다.',
    features: ['엄지·검지 핀치로 블록을 집고, 손을 움직여 옮깁니다', '손을 놓는 순간의 속도로 블록을 던집니다', '두 손이 각각 따로 집고 던집니다', '손 위치를 따라다니는 커서를 표시합니다'],
  },
  'Sensor Drone': {
    summary: '아두이노 MPU 센서를 손으로 기울이면 Unity 속 드론이 같은 방향으로 기울고 선회하게 만들었습니다. Cesium for Unity로 불러온 구글 실사 3D 지도(뉴욕 맨해튼) 위를 날고, 연결 상태·자세·위치를 관제 화면처럼 보여줍니다.',
    features: ['MPU 센서 → 아두이노(시리얼) → Python → UDP → Unity로 기울기를 실시간 전달', '좌우로 기울이면 그 방향으로 선회, 앞뒤로 기울이면 상승·하강', 'Google Photorealistic 3D Tiles 실사 지도 + 탑뷰 미니맵 + 드론 FPV 화면', '하단 HUD: 수신기·센서 연결 상태, 수신 Hz, 센서 원값, 자세계, WGS84 좌표'],
    solved: [['서울은 구글 3D가 위에서 찍은 데이터뿐이라 입체감이 없음', '입체 데이터가 있는 뉴욕 맨해튼으로 배경 변경'], ['센서 값이 0.5초 간격이라 드론이 뚝뚝 끊겨 움직임', '목표 각도로 부드럽게 따라가는 보간(Slerp) 적용'], ['선 접촉 불량으로 값이 끊겨도 원인을 알 수 없음', '수신기가 상태를 따로 보내 HUD에 연결 상태 표시, USB가 끊겨도 자동 재연결'], ['미니맵 카메라가 지도를 과하게 요청해 로딩이 멈춤', '미니맵 전용 저해상도 지도를 레이어로 분리, 충돌 메시를 꺼 로딩 최적화']],
  },
  'Sticky Note': {
    summary: '바탕화면에 포스트잇처럼 여러 장을 띄워 쓰는 Electron 데스크톱 메모 앱입니다. 학교와 집 컴퓨터에서 같은 메모를 이어 보려고 만들었고, 지금도 직접 쓰면서 기능을 추가하고 있습니다.',
    features: ['메모창을 닫는 순간 노션 데이터베이스에 체크박스·글머리·서식까지 저장', '구글 캘린더 연동: 달력에 일정 표시, 옆으로 펼쳐지는 큰 달력', '메모와 일정에 대해 물어보는 채팅 (Gemini API 또는 로컬 검색)', '색상 프리셋·커스텀 팔레트, 글라스 테마 (베타)'],
  },
};

// 소개 글 패널 만들기
function makeInfoPanel(info) {
  const box = document.createElement('section');
  box.className = 'work-info';
  const solved = (info.solved || []).map(([problem, fix]) => `<li><b>${problem}</b><span>${fix}</span></li>`).join('');
  box.innerHTML = `
    <div class="info-main"><h4>Overview</h4><p>${info.summary}</p>
      <h4>Key Features</h4><ul>${info.features.map(f => `<li>${f}</li>`).join('')}</ul></div>${info.solved ? `
    <div class="info-solved"><h4>Problem Solving</h4><ul>${solved}</ul></div>` : ''}`;
  return box;
}

// 유튜브 주소에서 영상 id와 세로 영상(shorts) 여부 뽑기
function parseYouTube(url) {
  const u = new URL(url);
  const parts = u.pathname.split('/').filter(Boolean);
  const short = parts[0] === 'shorts';
  const id = u.hostname.includes('youtu.be') ? parts[0]
    : (short || parts[0] === 'embed' ? parts[1] : u.searchParams.get('v'));
  return { id, short };
}

// 그림 하나 + 설명 한 줄을 묶는 상자
function makeFigure(media, caption, extraClass = '') {
  const fig = document.createElement('figure');
  fig.className = ('work-fig ' + extraClass).trim();
  fig.append(media);
  if (caption) {
    const cap = document.createElement('figcaption');
    cap.className = 'work-note'; cap.textContent = caption;
    fig.append(cap);
  }
  return fig;
}

// 묶음 제목 (예: Unity / Modeling / Real)
function makeGroupTitle(text) {
  const h = document.createElement('h5');
  h.className = 'work-group'; h.textContent = text;
  return h;
}

// 추가 이미지 목록 읽기
//  "#제목" = 묶음 제목 / "=" = 여기서 줄 바꿈 / "파일::설명" = 이미지 / "렌더|와이어::설명" = 비교 슬라이더
//  "앞|뒤|Before/After::설명" = 라벨을 바꾼 비교 슬라이더
function parseExtra(text) {
  const sections = [{ label: '', entries: [] }];
  (text || '').split(',').map(s => s.trim()).filter(Boolean).forEach(item => {
    if (item.startsWith('#')) { sections.push({ label: item.slice(1).trim(), entries: [] }); return; }
    const cur = sections[sections.length - 1];
    if (item === '=') { cur.entries.push({ kind: 'break' }); return; }
    const [body, caption] = item.split('::');
    const [src, wire, labels] = body.split('|');
    cur.entries.push(wire ? { kind: 'compare', src, wire, labels, caption } : { kind: 'img', src, caption });
  });
  return sections.filter(s => s.entries.length);
}

// [퍼즐 배열] 사진마다 가로세로 비율을 읽어서, 한 줄에 놓인 사진들의 높이가 똑같아지도록 크기를 맞춤 (자르지 않음)
//  - 비교 슬라이더는 맨 위, 가로로 아주 긴 사진은 맨 아래에 한 장씩 길게
//  - 혼자 남는 사진이 없게 줄을 나누고, 줄은 "=" 로 직접 나눌 수도 있음
function buildPuzzle(entries, title) {
  const box = document.createElement('div');
  box.className = 'work-puzzle';
  const GAP = 16, MAX_H = 620, TARGET = 1.7, WIDE = 2.4;

  const parts = entries.map(en => {
    if (en.kind === 'break') return { kind: 'break' };
    const media = en.kind === 'compare' ? makeCompare(en.src, en.wire, title, en.labels) : makeMedia(en.src, title);
    const first = en.kind === 'compare' ? media.querySelector('img') : media;
    return { kind: en.kind, fig: makeFigure(media, en.caption), first, ar: 1.5 };
  });

  // 이미지가 전부 불러와진 뒤에 비율을 읽어서 배치
  const loads = parts.filter(p => p.first).map(p => new Promise(done => {
    if (p.first.tagName === 'VIDEO') { p.ar = 16 / 9; done(); return; }
    const finish = () => { if (p.first.naturalWidth) p.ar = p.first.naturalWidth / p.first.naturalHeight; done(); };
    p.first.complete ? finish() : (p.first.addEventListener('load', finish), p.first.addEventListener('error', done));
  }));

  Promise.all(loads).then(() => {
    const compares = parts.filter(p => p.kind === 'compare');
    const tiles = [], wides = [];
    parts.forEach(p => {
      if (p.kind === 'break') tiles.push(p);
      else if (p.kind === 'img') (p.ar > WIDE ? wides : tiles).push(p);
    });

    const rows = [];
    compares.forEach(p => rows.push({ items: [p], type: 'compare' }));
    let row = [], sum = 0;
    const flush = () => { if (row.length) rows.push({ items: row, type: 'tiles' }); row = []; sum = 0; };
    tiles.forEach((t, i) => {
      if (t.kind === 'break') { flush(); return; }
      row.push(t); sum += t.ar;
      let left = 0;                                              // 이 줄 뒤에 같은 묶음에 남은 사진 수
      for (let j = i + 1; j < tiles.length && tiles[j].kind !== 'break'; j += 1) left += 1;
      if (sum >= TARGET && (left !== 1 || row.length >= 3)) flush();   // 1장만 남으면 이번 줄에 같이 (혼자 남는 사진 방지)
    });
    flush();
    wides.forEach(p => rows.push({ items: [p], type: 'wide' }));

    rows.forEach(r => {
      const el = document.createElement('div');
      el.className = 'puzzle-row is-' + r.type;
      r.items.forEach(p => el.append(p.fig));
      box.append(el);
    });

    // 화면 너비에 맞춰 사진 크기 계산 (한 줄 안의 사진은 높이가 같음)
    const layout = () => {
      if (!box.isConnected) { observer.disconnect(); return; }
      const W = box.clientWidth;
      if (!W) return;
      rows.forEach(r => {
        if (W < 700 || r.type === 'wide') { r.items.forEach(p => { p.fig.style.width = '100%'; }); return; }
        if (r.type === 'compare') { r.items[0].fig.style.width = ''; return; }
        const total = r.items.reduce((s, p) => s + p.ar, 0);
        const h = Math.min((W - GAP * (r.items.length - 1)) / total, MAX_H);
        r.items.forEach(p => { p.fig.style.width = Math.floor(p.ar * h) + 'px'; });
      });
    };
    const observer = new ResizeObserver(layout);
    observer.observe(box);
    layout();
  });
  return box;
}

document.querySelectorAll('.work-tile, .project-open').forEach(tile => {   // 3D 작업 타일 + 프로젝트 카드 둘 다 같은 크게 보기 창 사용
  const { title, render, wire, extra, thumb, video, videoCaptions, videoPoster, pdf, note } = tile.dataset;
  // 썸네일이 있으면 기본 큐브 아이콘 대신 표시
  if (thumb && tile.classList.contains('work-tile')) tile.querySelector('.work-thumb svg')?.replaceWith(makeImage(thumb, title));

  tile.addEventListener('click', event => {
    if (event.target.closest('a')) return;      // 카드 안의 GitHub 링크는 그대로 이동
    workMedia.replaceChildren();

    // ① 영상: 가로로 나란히 (여러 개면 한 줄에 같이, 세로 영상은 세로 비율 그대로)
    const videos = (video || '').split(',').map(url => url.trim()).filter(Boolean);
    if (videos.length) {
      const row = document.createElement('div');
      row.className = 'work-videos';
      videos.forEach((url, index) => {
        // 직접 올린 영상 파일(mp4)은 video 태그로, 원본 비율 그대로
        if (/\.(mp4|webm)$/i.test(url)) {
          const clip = document.createElement('video');
          clip.className = 'work-video is-file';
          clip.src = url; clip.controls = true; clip.muted = true; clip.playsInline = true; clip.preload = 'metadata';
          // 포스터도 쉼표로 영상마다 (하나만 있으면 첫 영상에만)
          const poster = (videoPoster || '').split(',')[index]?.trim();
          if (poster) clip.poster = poster;
          // 다른 영상과 같이 있으면 완성 데모처럼 맨 위 한 줄을 통째로 차지
          row.append(makeFigure(clip, (videoCaptions || '').split(',')[index]?.trim(), videos.length > 1 ? 'is-wide is-full' : 'is-wide'));
          return;
        }
        const { id, short } = parseYouTube(url);
        const frame = document.createElement('iframe');
        frame.className = 'work-video' + (short ? ' is-short' : '');
        frame.src = `https://www.youtube.com/embed/${id}?rel=0`;
        frame.title = `${title} 영상 ${index + 1}`;
        frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
        frame.allowFullscreen = true;
        row.append(makeFigure(frame, (videoCaptions || '').split(',')[index]?.trim(), short ? 'is-short' : 'is-wide'));
      });
      workMedia.append(row);
    }

    // ② 프로젝트 소개 글 (README 내용)
    if (PROJECT_INFO[title]) workMedia.append(makeInfoPanel(PROJECT_INFO[title]));

    // ③ 대표 이미지 / ④ 추가 이미지 (묶음별 퍼즐 배열)
    const heroGroup = tile.dataset.heroGroup;           // 대표 이미지가 속한 묶음 이름 (예: Unity)
    const sections = parseExtra(extra);
    if (render && tile.dataset.pair) {
      // 대표 이미지를 퍼즐의 첫 장으로 넣어서 다음 사진과 같은 줄에 나란히 놓음
      const first = wire ? { kind: 'compare', src: render, wire, caption: note } : { kind: 'img', src: render, caption: note };
      if (sections.length && !sections[0].label) sections[0].entries.unshift(first);
      else sections.unshift({ label: '', entries: [first] });
    } else if (render) {
      if (heroGroup) workMedia.append(makeGroupTitle(heroGroup));
      const hero = wire ? makeCompare(render, wire, title) : makeMedia(render, title);
      workMedia.append(makeFigure(hero, note, 'work-hero'));
    } else if (!videos.length && !pdf && !sections.length) {   // 추가 이미지도 없을 때만 "준비 중"
      const empty = document.createElement('p');
      empty.className = 'work-empty'; empty.textContent = '이미지를 준비 중입니다.';
      workMedia.append(empty);
    }
    sections.forEach((sec, i) => {
      if (sec.label && !(i === 0 && sec.label === heroGroup)) workMedia.append(makeGroupTitle(sec.label));
      workMedia.append(buildPuzzle(sec.entries, title));
    });

    // ⑤ PDF 자료
    if (pdf) {
      const label = /report/i.test(pdf) ? '최종 보고서' : '발표 자료';
      const box = document.createElement('section');
      box.className = 'work-pdf-box';
      const link = document.createElement('a');
      link.className = 'work-pdf-link';
      link.href = pdf; link.target = '_blank'; link.rel = 'noopener';
      link.textContent = `${label} PDF 새 창에서 보기 ↗`;
      const frame = document.createElement('iframe');
      frame.className = 'work-pdf';
      frame.src = pdf; frame.title = `${title} ${label}`;
      box.append(link, frame);
      workMedia.append(box);
    }

    workCaption.textContent = title;
    workViewer.scrollTop = 0;
    workViewer.showModal();
  });
});

// 닫기 버튼 / 바깥 클릭으로 닫기
workViewer?.querySelector('.work-close').addEventListener('click', () => workViewer.close());
workViewer?.addEventListener('click', event => { if (event.target === workViewer) workViewer.close(); });
workViewer?.addEventListener('close', () => workMedia.replaceChildren());

// ── [히어로 와이어프레임] 마우스 위치에 따라 살짝 기울이기 ──
const wireStage = document.querySelector('.wire-stage');
const wireHero = document.querySelector('.wire-hero');
const wireCanTilt = matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
if (wireStage && wireHero && wireCanTilt) {
  wireStage.addEventListener('pointermove', event => {
    const box = wireStage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;   // -0.5 ~ 0.5
    const y = (event.clientY - box.top) / box.height - 0.5;
    wireHero.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
  });
  wireStage.addEventListener('pointerleave', () => { wireHero.style.transform = ''; });
}


// ── [히어로 빛 입자] 별똥별처럼 작은 빛이 와이어의 '직선 구간'만 따라 천천히 지나감 ──
// WIRE_SEGMENTS: 와이어에서 미리 뽑아둔 직선 목록 (car_wire_map.js)
(() => {
  const data = window.WIRE_SEGMENTS;
  const cvs = document.querySelector('.wire-sparks');
  if (!data || !cvs || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cvs.getContext('2d');
  const MAX_SPARKS = 4;                    // 동시에 지나가는 빛 개수 (적게)
  const TAIL = 110;                        // 꼬리 길이 (이미지 픽셀 기준)

  // 빛 하나 새로 만들기: 직선 하나를 골라 한쪽 끝에서 반대쪽 끝으로
  const makeSpark = delay => {
    const [x1, y1, x2, y2] = data.lines[(Math.random() * data.lines.length) | 0];
    const flip = Math.random() < 0.5;
    const len = Math.hypot(x2 - x1, y2 - y1);
    return {
      ax: flip ? x2 : x1, ay: flip ? y2 : y1, bx: flip ? x1 : x2, by: flip ? y1 : y2,
      len, dist: -delay,                   // dist가 음수인 동안은 대기
      speed: 0.35 + Math.random() * 0.3,   // 프레임당 이동 픽셀 (아주 느리게)
      phase: Math.random() * Math.PI * 2,
    };
  };
  const sparks = Array.from({ length: MAX_SPARKS }, (_, i) => makeSpark(i * 140 + Math.random() * 120));

  let scale = 1, ratioPx = 1;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const box = cvs.getBoundingClientRect();
    cvs.width = Math.round(box.width * ratio); cvs.height = Math.round(box.height * ratio);
    scale = cvs.width / data.w; ratioPx = ratio;
  };
  resize();
  addEventListener('resize', resize);

  let visible = true;                       // 화면 밖이면 멈춤
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(cvs);

  // 중심에서 바깥으로 가늘어지는 빛줄기 하나 (다이아몬드 반짝임용)
  const drawRay = (x, y, len, ang, alpha) => {
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.4, `rgba(185,230,255,${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(150,210,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 0.7 * ratioPx;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  };

  let tick = 0;
  const frame = () => {
    requestAnimationFrame(frame);
    if (!visible) return;
    tick += 1;
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    ctx.lineCap = 'round';
    sparks.forEach((s, i) => {
      s.dist += s.speed;
      if (s.dist < 0) return;                                   // 아직 대기 중
      if (s.dist > s.len + TAIL) { sparks[i] = makeSpark(60 + Math.random() * 240); return; }
      const ux = (s.bx - s.ax) / s.len, uy = (s.by - s.ay) / s.len;   // 진행 방향
      const head = Math.min(s.dist, s.len);
      const tail = Math.max(0, s.dist - TAIL);
      const hx = (s.ax + ux * head) * scale, hy = (s.ay + uy * head) * scale;
      const tx = (s.ax + ux * tail) * scale, ty = (s.ay + uy * tail) * scale;
      // 선 시작/끝에서 부드럽게 나타나고 사라지기
      const fade = Math.min(1, s.dist / 40, (s.len + TAIL - s.dist) / 60);
      // 꼬리: 머리 쪽은 밝고 굵게, 끝으로 갈수록 가늘고 투명하게 (별똥별)
      const g = ctx.createLinearGradient(tx, ty, hx, hy);
      g.addColorStop(0, 'rgba(150,210,255,0)');
      g.addColorStop(0.7, `rgba(190,232,255,${0.35 * fade})`);
      g.addColorStop(1, `rgba(255,255,255,${0.85 * fade})`);
      ctx.strokeStyle = g; ctx.lineWidth = 1.1 * ratioPx;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      if (s.dist > s.len) return;                               // 머리가 끝에 닿으면 꼬리만 사라지게
      // 머리: 뾰족한 다이아몬드 반짝임
      const twinkle = 0.7 + 0.3 * Math.sin(tick * 0.06 + s.phase);
      const a = fade * twinkle;
      const long = (5 + 2 * twinkle) * ratioPx, short = long * 0.45;
      [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ang => drawRay(hx, hy, long, ang, a));
      [1, 3, 5, 7].forEach(k => drawRay(hx, hy, short, k * Math.PI / 4, a * 0.5));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(hx, hy, 0.7 * ratioPx, 0, Math.PI * 2); ctx.fill();
    });
  };
  frame();
})();

// ── [히어로 키워드 칩] 차 주위를 행성 궤도처럼 천천히 돌기 ──
(() => {
  const stage = document.querySelector('.wire-stage');
  if (!stage || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const chips = [...stage.querySelectorAll('.float-chip')];
  stage.classList.add('orbiting');
  const TILT = -10 * Math.PI / 180;        // 궤도를 살짝 기울임
  let angle = 0;
  const tick = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    const cx = w / 2, cy = h * 0.52, rx = w * 0.42, ry = h * 0.36;
    chips.forEach((chip, i) => {
      const a = angle + (i * Math.PI * 2) / chips.length;     // 칩끼리 같은 간격
      const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      const x = cx + ex * Math.cos(TILT) - ey * Math.sin(TILT);
      const y = cy + ex * Math.sin(TILT) + ey * Math.cos(TILT);
      const front = (Math.sin(a) + 1) / 2;                     // 1이면 앞(아래쪽), 0이면 뒤(위쪽)
      chip.style.transform = `translate3d(${Math.round(x - chip.offsetWidth / 2)}px, ${Math.round(y - chip.offsetHeight / 2)}px, 0)`;
      chip.style.opacity = (0.72 + front * 0.28).toFixed(2);
      chip.style.zIndex = front > 0.5 ? 3 : 0;                // 뒤로 가면 차 뒤로 숨음
    });
    angle += 0.0022;                                           // 속도 (클수록 빠름)
    requestAnimationFrame(tick);
  };
  tick();
})();
