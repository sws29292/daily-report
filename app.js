const 작성일입력 = document.getElementById('reportDate');
const apiKey입력 = document.getElementById('apiKeyInput');
const apiKey상태 = document.getElementById('apiKeyStatus');
const 메신저입력 = document.getElementById('messengerInput');
const jira입력 = document.getElementById('jiraInput');
const 보고서출력 = document.getElementById('reportOutput');
const 보고서방식표시 = document.getElementById('reportMode');
const 보고서제목표시 = document.getElementById('reportTitle');
const 요약표본문 = document.getElementById('summaryTableBody');
const 생성시각표시 = document.getElementById('reportGeneratedAt');
const 상태표시 = document.getElementById('appStatus');
const 샘플불러오기버튼 = document.getElementById('loadSampleBtn');
const 로컬생성버튼 = document.getElementById('generateBtn');
const ai생성버튼 = document.getElementById('aiGenerateBtn');
const 복사버튼 = document.getElementById('copyBtn');
const 다운로드버튼 = document.getElementById('downloadBtn');
const 초기화버튼 = document.getElementById('resetBtn');
const apiKey저장버튼 = document.getElementById('saveApiKeyBtn');
const apiKey삭제버튼 = document.getElementById('deleteApiKeyBtn');

const API_KEY_STORAGE_KEY = 'securex_api_key';
const OPENAI_RESPONSES_ENDPOINT = 'https://api.openai.com/v1/responses';
const MODEL_NAME = 'gpt-4o-mini';

const 샘플_메신저_대체값 = `2026-06-25 09:10 김민수: 오늘 VPN 접속 지연 문의가 있었습니다.
2026-06-25 10:20 이서연: 로그 확인 후 인증 서버 응답이 느린 것을 확인했고 긴급 우선 대응 중입니다.
2026-06-25 13:40 박지훈: 사용자 PC 재연결 후 정상 접속 확인했습니다.
2026-06-25 15:05 김민수: 내일 오전까지 장애 원인 분석 결과를 다시 공유하겠습니다.
2026-06-25 16:10 이서연: 고객사 추가 로그가 필요해서 보안운영팀 지원을 요청했습니다.`;

const 샘플_JIRA_대체값 = `이슈키,요약,상태,담당자,우선순위,기한
SX-101,VPN 접속 지연 원인 분석,진행중,김민수,높음,2026-06-26
SX-102,인증 서버 응답 최적화,완료,이서연,중간,2026-06-25
SX-103,사용자 재연결 가이드 정리,대기중,박지훈,낮음,2026-06-27
SX-104,고객사 추가 로그 수집,이슈,이서연,높음,2026-06-25`;

let 현재보고서 = null;

function 오늘날짜문자열() {
  const 오늘 = new Date();
  const 연도 = 오늘.getFullYear();
  const 월 = String(오늘.getMonth() + 1).padStart(2, '0');
  const 일 = String(오늘.getDate()).padStart(2, '0');
  return `${연도}-${월}-${일}`;
}

function 현재시각문자열() {
  return new Date().toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function 상태메시지(문구) {
  상태표시.textContent = 문구;
}

function 보고서방식메시지(문구) {
  보고서방식표시.textContent = 문구;
}

function apiKey상태업데이트() {
  const 저장된값 = localStorage.getItem(API_KEY_STORAGE_KEY);
  apiKey상태.textContent = 저장된값 ? 'API Key 설정됨' : 'API Key 미설정';
}

function 줄목록정리(텍스트) {
  return 텍스트
    .split(/\r?\n/)
    .map((줄) => 줄.trim())
    .filter(Boolean);
}

function 상태문구정리(문구) {
  return 문구.replace(/\s+/g, ' ').trim();
}

function 민감정보마스킹(텍스트) {
  return 텍스트
    .replace(/https?:\/\/[^\s)]+/gi, '[마스킹 필요]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[마스킹 필요]')
    .replace(/\bsk-[A-Za-z0-9]{10,}\b/gi, '[마스킹 필요]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[마스킹 필요]')
    .replace(/\b(api[_-]?key|apikey|openai[_-]?api[_-]?key)\b/gi, 'API Key');
}

function 입력데이터정리(텍스트) {
  return 민감정보마스킹(상태문구정리(텍스트));
}

function CSV파싱(텍스트) {
  const 줄들 = 줄목록정리(텍스트);
  if (줄들.length === 0) {
    return [];
  }

  const 행들 = 줄들.map((줄) => {
    const 값들 = [];
    let 현재값 = '';
    let 따옴표안 = false;

    for (let 인덱스 = 0; 인덱스 < 줄.length; 인덱스 += 1) {
      const 글자 = 줄[인덱스];
      const 다음글자 = 줄[인덱스 + 1];

      if (글자 === '"' && 따옴표안 && 다음글자 === '"') {
        현재값 += '"';
        인덱스 += 1;
        continue;
      }

      if (글자 === '"') {
        따옴표안 = !따옴표안;
        continue;
      }

      if (글자 === ',' && !따옴표안) {
        값들.push(현재값.trim());
        현재값 = '';
        continue;
      }

      현재값 += 글자;
    }

    값들.push(현재값.trim());
    return 값들;
  });

  const 머리글 = 행들.shift() || [];
  return 행들.map((값들) => {
    const 객체 = {};
    머리글.forEach((열, 인덱스) => {
      객체[열 || `열${인덱스 + 1}`] = 값들[인덱스] || '';
    });
    return 객체;
  });
}

function 열찾기(열이름목록, 패턴들) {
  return 열이름목록.find((열이름) => 패턴들.some((패턴) => 패턴.test(열이름)));
}

function 업무상태정규화(상태값) {
  const 값 = (상태값 || '').toLowerCase();
  if (/완료|done|closed|resolved/.test(값)) return '완료';
  if (/진행|in progress|working|doing/.test(값)) return '진행 중';
  if (/대기|pending|todo|open|backlog/.test(값)) return '대기';
  if (/이슈|지연|blocked|blocker|hold|delay|risk/.test(값)) return '모니터링';
  if (/예정|planned|schedule|scheduled/.test(값)) return '예정';
  return '추가 확인 필요';
}

function 우선순위정규화(우선순위값, 제목, 상태) {
  const 우선 = (우선순위값 || '').toLowerCase();
  const 요약 = (제목 || '').toLowerCase();
  const 상태값 = (상태 || '').toLowerCase();
  if (/높음|긴급|high|critical|urgent|major|sev1|p1/.test(우선) || /긴급|장애|고객/.test(요약)) return 'High';
  if (/중간|medium|mid|p2/.test(우선)) return 'Medium';
  if (/낮음|low|p3|p4/.test(우선)) return 'Low';
  if (/이슈|지연|blocked|hold|risk/.test(상태값)) return 'High';
  return '추가 확인 필요';
}

function 메신저분석(텍스트) {
  const 줄들 = 줄목록정리(텍스트);
  const 결과 = {
    줄수: 줄들.length,
    완료: [],
    진행중: [],
    이슈: [],
    예정: [],
    지원: [],
    공유: []
  };

  줄들.forEach((줄) => {
    const 내용 = 줄;
    if (/완료|종료|배포 완료|처리 완료/.test(줄)) 결과.완료.push(내용);
    if (/진행|조치|대응|분석|확인 중|작업 중/.test(줄)) 결과.진행중.push(내용);
    if (/이슈|장애|지연|오류|실패|문제|차단/.test(줄)) 결과.이슈.push(내용);
    if (/내일|오전까지|예정|추가 확인|재확인|다시 공유/.test(줄)) 결과.예정.push(내용);
    if (/지원|협조|요청|확인 부탁|도움|로그/.test(줄)) 결과.지원.push(내용);
    if (/공유|안내|전파|참고/.test(줄)) 결과.공유.push(내용);
  });

  return 결과;
}

function jira분석(텍스트) {
  const 행들 = CSV파싱(텍스트);
  const 결과 = {
    전체건수: 행들.length,
    완료: [],
    진행중: [],
    지연이슈: [],
    예정: [],
    지원필요: [],
    원본행들: []
  };

  if (행들.length === 0) {
    return 결과;
  }

  const 열이름 = Object.keys(행들[0]);
  const 상태열 = 열찾기(열이름, [/상태/i, /status/i]);
  const 요약열 = 열찾기(열이름, [/요약/i, /summary/i, /title/i, /제목/i]);
  const 이슈열 = 열찾기(열이름, [/이슈/i, /key/i, /issue/i]);
  const 담당자열 = 열찾기(열이름, [/담당자/i, /assignee/i, /owner/i]);
  const 우선순위열 = 열찾기(열이름, [/우선순위/i, /priority/i, /severity/i]);
  const 기한열 = 열찾기(열이름, [/기한/i, /due/i, /eta/i, /예정/i]);

  행들.forEach((행) => {
    const 상태원문 = 상태열 ? 행[상태열] : '';
    const 요약 = 요약열 ? 행[요약열] : '요약 없음';
    const 이슈키 = 이슈열 ? 행[이슈열] : '';
    const 담당자 = 담당자열 ? 행[담당자열] : '';
    const 우선순위 = 우선순위열 ? 행[우선순위열] : '';
    const 기한 = 기한열 ? 행[기한열] : '';
    const 상태 = 업무상태정규화(상태원문);
    const 우선 = 우선순위정규화(우선순위, 요약, 상태원문);
    const 주요내용 = [이슈키, 요약].filter(Boolean).join(' / ');
    const 표시담당자 = 담당자 || '추가 확인 필요';
    const 다음조치 = 기한
      ? `기한 ${기한} 확인`
      : 상태 === '완료'
        ? '완료 사항 공유'
        : 상태 === '진행 중'
          ? '진행 상황 점검'
          : 상태 === '모니터링'
            ? '원인 및 영향 확인'
            : '추가 확인 필요';

    결과.원본행들.push({
      구분: 이슈키 || 요약 || '추가 확인 필요',
      주요내용,
      담당자: 표시담당자,
      상태,
      우선순위: 우선,
      다음조치
    });

    const 묶음 = `${주요내용} ${상태원문} ${우선순위} ${기한}`.toLowerCase();
    if (상태 === '완료') {
      결과.완료.push({ 주요내용, 담당자: 표시담당자, 상태, 우선순위: 우선, 다음조치 });
    }
    if (상태 === '진행 중') {
      결과.진행중.push({ 주요내용, 담당자: 표시담당자, 상태, 우선순위: 우선, 다음조치 });
    }
    if (상태 === '모니터링' || /지연|이슈|blocked|hold|risk/.test(묶음)) {
      결과.지연이슈.push({ 주요내용, 담당자: 표시담당자, 상태: 상태 === '추가 확인 필요' ? '모니터링' : 상태, 우선순위: 우선, 다음조치 });
    }
    if (상태 === '예정' || /내일|tomorrow|예정/.test(묶음)) {
      결과.예정.push({ 주요내용, 담당자: 표시담당자, 상태: '예정', 우선순위: 우선, 다음조치 });
    }
    if (우선 === 'High' || /지원|로그|협조|확인 요청/.test(묶음)) {
      결과.지원필요.push({ 주요내용, 담당자: 표시담당자, 상태: 상태 === '추가 확인 필요' ? '추가 확인 필요' : 상태, 우선순위: 우선, 다음조치 });
    }
  });

  return 결과;
}

function 요약행구성(분석) {
  const 완료대표 = 분석.jira.완료[0] || 분석.메신저.완료[0];
  const 진행대표 = 분석.jira.진행중[0] || 분석.메신저.진행중[0];
  const 이슈대표 = 분석.jira.지연이슈[0] || 분석.메신저.이슈[0];
  const 예정대표 = 분석.jira.예정[0] || 분석.메신저.예정[0];
  const 지원대표 = 분석.jira.지원필요[0] || 분석.메신저.지원[0];

  const 행목록 = [
    {
      구분: '완료 업무',
      주요내용: 완료대표 ? 완료대표.주요내용 : '완료된 주요 업무가 있습니다.',
      담당자: 완료대표 ? 완료대표.담당자 : '추가 확인 필요',
      상태: 완료대표 ? 완료대표.상태 : '완료',
      우선순위: 완료대표 ? 완료대표.우선순위 : 'Medium',
      다음조치: 완료대표 ? 완료대표.다음조치 : '완료 내역 공유'
    },
    {
      구분: '진행 중 업무',
      주요내용: 진행대표 ? 진행대표.주요내용 : '진행 중인 주요 업무가 있습니다.',
      담당자: 진행대표 ? 진행대표.담당자 : '추가 확인 필요',
      상태: 진행대표 ? 진행대표.상태 : '진행 중',
      우선순위: 진행대표 ? 진행대표.우선순위 : 'Medium',
      다음조치: 진행대표 ? 진행대표.다음조치 : '진행 상황 점검'
    },
    {
      구분: '지연/이슈 업무',
      주요내용: 이슈대표 ? 이슈대표.주요내용 : '지연 또는 이슈 항목이 있습니다.',
      담당자: 이슈대표 ? 이슈대표.담당자 : '추가 확인 필요',
      상태: 이슈대표 ? 이슈대표.상태 : '모니터링',
      우선순위: 이슈대표 ? 이슈대표.우선순위 : 'High',
      다음조치: 이슈대표 ? 이슈대표.다음조치 : '원인 및 영향 확인'
    },
    {
      구분: '내일 예정 업무',
      주요내용: 예정대표 ? 예정대표.주요내용 : '내일 확인 예정 업무가 있습니다.',
      담당자: 예정대표 ? 예정대표.담당자 : '추가 확인 필요',
      상태: 예정대표 ? 예정대표.상태 : '예정',
      우선순위: 예정대표 ? 예정대표.우선순위 : 'Medium',
      다음조치: 예정대표 ? 예정대표.다음조치 : '내일 일정 확인'
    },
    {
      구분: '지원 필요 업무',
      주요내용: 지원대표 ? 지원대표.주요내용 : '지원이 필요한 항목이 있습니다.',
      담당자: 지원대표 ? 지원대표.담당자 : '추가 확인 필요',
      상태: 지원대표 ? 지원대표.상태 : '추가 확인 필요',
      우선순위: 지원대표 ? 지원대표.우선순위 : 'High',
      다음조치: 지원대표 ? 지원대표.다음조치 : '지원 범위 확인'
    }
  ];

  return 행목록;
}

function 본문섹션생성(제목, 항목목록, 기본문구) {
  const lines = [`## ${제목}`];
  if (!항목목록 || 항목목록.length === 0) {
    lines.push(`- ${기본문구}`);
    return lines.join('\n');
  }

  항목목록.forEach((항목) => {
    lines.push(`- ${항목}`);
  });
  return lines.join('\n');
}

function 본문텍스트생성(보고서) {
  const sections = [];
  sections.push(`## ${보고서.제목}`);
  sections.push(`- 생성 방식: ${보고서.생성방식}`);
  sections.push(`- 작성일: ${보고서.작성일}`);
  sections.push(`- 생성 시각: ${보고서.생성시각}`);
  sections.push('');
  sections.push(본문섹션생성('일일 업무 요약', [보고서.요약], '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('주요 완료 업무', 보고서.본문.완료, '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('진행 중 업무', 보고서.본문.진행중, '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('지연/이슈 사항', 보고서.본문.지연이슈, '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('내일 예정 업무', 보고서.본문.예정, '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('지원 필요 사항', 보고서.본문.지원필요, '추가 확인 필요'));
  sections.push('');
  sections.push(본문섹션생성('내부 공유 메모', 보고서.본문.공유메모, '추가 확인 필요'));
  return sections.join('\n');
}

function 표텍스트생성(rows) {
  const 헤더 = ['구분', '주요 내용', '담당자', '상태', '우선순위', '다음 조치'];
  const 구분선 = 헤더.map(() => '---');
  const body = rows.map((row) => [
    row.구분,
    row.주요내용,
    row.담당자,
    row.상태,
    row.우선순위,
    row.다음조치
  ]);
  return [헤더, 구분선, ...body]
    .map((행) => `| ${행.join(' | ')} |`)
    .join('\n');
}

function 보고서텍스트생성(보고서) {
  return 본문텍스트생성(보고서);
}

function 텍스트렌더링(문자열) {
  return 문자열 || '추가 확인 필요';
}

function 요약표렌더링(rows) {
  if (!rows || rows.length === 0) {
    요약표본문.innerHTML = '<tr><td colspan="6" class="빈-상태">아직 생성된 요약표가 없습니다. 샘플 데이터를 불러오거나 보고서를 생성해 주세요.</td></tr>';
    return;
  }

  요약표본문.innerHTML = rows.map((row) => {
    const highClass = row.우선순위 === 'High' ? ' high-priority' : '';
    return `
      <tr class="${highClass.trim()}">
        <td>${텍스트렌더링(row.구분)}</td>
        <td>${텍스트렌더링(row.주요내용)}</td>
        <td>${텍스트렌더링(row.담당자)}</td>
        <td>${텍스트렌더링(row.상태)}</td>
        <td>${텍스트렌더링(row.우선순위)}</td>
        <td>${텍스트렌더링(row.다음조치)}</td>
      </tr>
    `;
  }).join('');
}

function 보고서명생성(작성일) {
  return `SecureX 일일 업무보고서 (${작성일})`;
}

function 파일명생성(작성일) {
  return `securex_daily_report_${작성일}.txt`;
}

function 보고서모델생성(분석, 작성일, 생성방식) {
  const 요약표 = 요약행구성(분석);
  const 요약문장 = [
    `작성일 ${작성일} 기준으로 메신저 ${분석.메신저.줄수}건과 JIRA ${분석.jira.전체건수}건을 종합했습니다.`,
    `완료 ${분석.jira.완료.length}건, 진행 중 ${분석.jira.진행중.length}건, 지연/이슈 ${분석.jira.지연이슈.length}건, 지원 필요 ${분석.jira.지원필요.length}건으로 확인되었습니다.`,
    '추가 확인이 필요한 항목은 별도 점검이 필요합니다.'
  ].join(' ');

  const 본문 = {
    완료: 분석.jira.완료.map((항목) => 항목.주요내용),
    진행중: 분석.jira.진행중.map((항목) => 항목.주요내용),
    지연이슈: 분석.jira.지연이슈.map((항목) => 항목.주요내용),
    예정: 분석.jira.예정.map((항목) => 항목.주요내용),
    지원필요: 분석.jira.지원필요.map((항목) => 항목.주요내용),
    공유메모: 분석.메신저.공유.slice(0, 5)
  };

  return {
    제목: 보고서명생성(작성일),
    작성일,
    생성시각: 현재시각문자열(),
    생성방식,
    요약: 요약문장,
    요약표,
    본문
  };
}

function 로컬본문기본생성(보고서) {
  return [
    본문섹션생성('일일 업무 요약', [보고서.요약], '추가 확인 필요'),
    '',
    본문섹션생성('주요 완료 업무', 보고서.본문.완료, '추가 확인 필요'),
    '',
    본문섹션생성('진행 중 업무', 보고서.본문.진행중, '추가 확인 필요'),
    '',
    본문섹션생성('지연/이슈 사항', 보고서.본문.지연이슈, '추가 확인 필요'),
    '',
    본문섹션생성('내일 예정 업무', 보고서.본문.예정, '추가 확인 필요'),
    '',
    본문섹션생성('지원 필요 사항', 보고서.본문.지원필요, '추가 확인 필요'),
    '',
    본문섹션생성('내부 공유 메모', 보고서.본문.공유메모, '추가 확인 필요')
  ].join('\n');
}

function 로컬보고서생성() {
  const 작성일 = 작성일입력.value || 오늘날짜문자열();
  const 메신저 = 메신저입력.value.trim();
  const JIRA = jira입력.value.trim();

  if (!메신저 || !JIRA) {
    상태메시지('메신저 대화 내용과 JIRA 업무 데이터를 모두 입력한 뒤 다시 시도해 주세요.');
    보고서방식메시지('보고서 생성 방식: 로컬 샘플 생성');
    현재보고서 = null;
    초기표시();
    return;
  }

  const 분석 = {
    메신저: 메신저분석(메신저),
    jira: jira분석(JIRA)
  };
  const 보고서 = 보고서모델생성(분석, 작성일, '로컬 샘플 생성');
  보고서.본문 = {
    완료: 분석.jira.완료.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
    진행중: 분석.jira.진행중.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
    지연이슈: 분석.jira.지연이슈.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
    예정: 분석.jira.예정.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
    지원필요: 분석.jira.지원필요.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
    공유메모: 분석.메신저.공유.length > 0 ? 분석.메신저.공유 : ['추가 확인 필요']
  };

  현재보고서 = 보고서;
  현재보고서.본문텍스트 = 로컬본문기본생성(현재보고서);
  현재보고서.전체텍스트 = 현재보고서.본문텍스트;
  현재보고서.파일명 = 파일명생성(작성일);
  렌더링();
  상태메시지('로컬 샘플 보고서를 생성했습니다. OpenAI API는 호출하지 않았습니다.');
}

function 초기표시() {
  요약표렌더링([]);
  보고서제목표시.textContent = '보고서 제목: 아직 생성되지 않음';
  보고서출력.textContent = '아직 생성된 보고서가 없습니다.\n샘플 데이터를 불러오거나 직접 입력한 뒤 "로컬 샘플 보고서 생성" 버튼을 눌러 주세요.';
  생성시각표시.textContent = '보고서 생성 시각: 아직 생성되지 않음';
}

function 렌더링() {
  if (!현재보고서) {
    초기표시();
    보고서방식메시지('보고서 생성 방식: 대기 중');
    return;
  }

  보고서방식메시지(`보고서 생성 방식: ${현재보고서.생성방식}`);
  보고서제목표시.textContent = `보고서 제목: ${현재보고서.제목}`;
  요약표렌더링(현재보고서.요약표);
  보고서출력.textContent = 현재보고서.본문텍스트 || 로컬본문기본생성(현재보고서);
  생성시각표시.textContent = `보고서 생성 시각: ${현재보고서.생성시각}`;
}

function AI본문요청문구(분석, 작성일) {
  return [
    `작성일: ${작성일}`,
    `메신저 원문 ${분석.메신저.줄수}줄, JIRA 업무 ${분석.jira.전체건수}건`,
    '아래 메신저와 JIRA 데이터를 종합해서 실무용 일일 업무보고서 본문만 작성해 주세요.',
    '반드시 아래 구조를 지켜서 각 제목을 ## 수준으로 작성해 주세요.',
    '## 일일 업무 요약',
    '## 주요 완료 업무',
    '## 진행 중 업무',
    '## 지연/이슈 사항',
    '## 내일 예정 업무',
    '## 지원 필요 사항',
    '## 내부 공유 메모',
    '보고서 문체는 팀장에게 공유할 수 있는 업무보고서 톤으로 작성해 주세요.',
    '입력 데이터에 없는 사실은 추측하지 말고 "추가 확인 필요"라고 표시해 주세요.',
    '고객명, 계정, IP, 내부 URL, API Key 같은 민감정보가 보이면 그대로 노출하지 말고 "마스킹 필요"라고 표시해 주세요.'
  ].join('\n');
}

function AI프롬프트공통(분석, 작성일) {
  return [
    '다음 입력을 보고서 작성에 활용해 주세요.',
    '',
    `메신저 요약: ${분석.메신저.줄수}줄`,
    `JIRA 요약: ${분석.jira.전체건수}건`,
    '',
    '메신저 대화 내용:',
    입력데이터정리(메신저입력.value.trim()),
    '',
    'JIRA 업무 데이터:',
    입력데이터정리(jira입력.value.trim()),
    '',
    AI본문요청문구(분석, 작성일)
  ].join('\n');
}

function AI본문기본텍스트(분석, 작성일) {
  return [
    본문섹션생성('일일 업무 요약', [
      `작성일 ${작성일} 기준으로 메신저와 JIRA 데이터를 종합했습니다.`,
      `완료 ${분석.jira.완료.length}건, 진행 중 ${분석.jira.진행중.length}건, 지연/이슈 ${분석.jira.지연이슈.length}건이 확인되었습니다.`
    ], '추가 확인 필요'),
    '',
    본문섹션생성('주요 완료 업무', 분석.jira.완료.map((항목) => 항목.주요내용), '추가 확인 필요'),
    '',
    본문섹션생성('진행 중 업무', 분석.jira.진행중.map((항목) => 항목.주요내용), '추가 확인 필요'),
    '',
    본문섹션생성('지연/이슈 사항', 분석.jira.지연이슈.map((항목) => 항목.주요내용), '추가 확인 필요'),
    '',
    본문섹션생성('내일 예정 업무', 분석.jira.예정.map((항목) => 항목.주요내용), '추가 확인 필요'),
    '',
    본문섹션생성('지원 필요 사항', 분석.jira.지원필요.map((항목) => 항목.주요내용), '추가 확인 필요'),
    '',
    본문섹션생성('내부 공유 메모', 분석.메신저.공유, '추가 확인 필요')
  ].join('\n');
}

function 응답텍스트추출(결과) {
  return 결과?.output
    ?.flatMap((항목) => 항목?.content || [])
    ?.filter((콘텐츠) => 콘텐츠?.type === 'output_text')
    ?.map((콘텐츠) => 콘텐츠.text)
    ?.join('\n')
    ?.trim() || '';
}

async function ai보고서생성() {
  const apiKey = localStorage.getItem(API_KEY_STORAGE_KEY);
  보고서방식메시지('보고서 생성 방식: AI 보고서 생성');

  if (!apiKey) {
    현재보고서 = null;
    초기표시();
    보고서출력.textContent = 'API Key가 설정되지 않았습니다. 먼저 API Key를 입력해 주세요.';
    상태메시지('AI 보고서를 생성하려면 API Key가 필요합니다.');
    return;
  }

  const 작성일 = 작성일입력.value || 오늘날짜문자열();
  const 메신저 = 메신저입력.value.trim();
  const JIRA = jira입력.value.trim();

  if (!메신저 || !JIRA) {
    현재보고서 = null;
    초기표시();
    보고서출력.textContent = '메신저 대화 내용과 JIRA 업무 데이터를 모두 입력한 뒤 다시 시도해 주세요.';
    상태메시지('AI 보고서 생성에 필요한 입력값이 부족합니다.');
    return;
  }

  상태메시지('AI 보고서를 생성 중입니다...');

  const 분석 = {
    메신저: 메신저분석(메신저),
    jira: jira분석(JIRA)
  };
  const 공통프롬프트 = AI프롬프트공통(분석, 작성일);

  const 요청본문 = {
    model: MODEL_NAME,
    instructions: [
      '너는 SecureX 기술지원팀의 일일 업무보고서를 작성하는 도우미다.',
      '반드시 한국어로 작성하고, 지정된 섹션 제목을 유지한다.',
      '보고서 문체는 팀장에게 공유할 수 있는 업무보고서 톤으로 작성한다.',
      '입력 데이터에 없는 사실은 추측하지 말고 "추가 확인 필요"라고 표시한다.',
      '고객명, 계정, IP, 내부 URL, API Key 같은 민감정보는 그대로 노출하지 말고 "마스킹 필요"라고 표시한다.',
      '출력은 본문만 반환하고 코드블록은 사용하지 않는다.'
    ].join('\n'),
    input: 공통프롬프트,
    temperature: 0.2,
    max_output_tokens: 1200
  };

  try {
    const 응답 = await fetch(OPENAI_RESPONSES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(요청본문)
    });

    if (!응답.ok) {
      throw new Error(`OpenAI API 오류: ${응답.status}`);
    }

    const 결과 = await 응답.json();
    const AI본문 = 응답텍스트추출(결과) || AI본문기본텍스트(분석, 작성일);
    const 보고서 = 보고서모델생성(분석, 작성일, 'AI 보고서 생성');
    보고서.본문 = {
      완료: 분석.jira.완료.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
      진행중: 분석.jira.진행중.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
      지연이슈: 분석.jira.지연이슈.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
      예정: 분석.jira.예정.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
      지원필요: 분석.jira.지원필요.map((항목) => `${항목.주요내용}${항목.담당자 ? ` (${항목.담당자})` : ''}`),
      공유메모: 분석.메신저.공유.length > 0 ? 분석.메신저.공유 : ['추가 확인 필요']
    };
    보고서.본문텍스트 = AI본문;
    보고서.전체텍스트 = AI본문;
    보고서.파일명 = 파일명생성(작성일);
    현재보고서 = 보고서;
    렌더링();
    상태메시지('AI 보고서를 생성했습니다.');
  } catch (오류) {
    현재보고서 = null;
    초기표시();
    보고서출력.textContent = 'AI 보고서 생성 중 오류가 발생했습니다. API Key와 네트워크 상태를 확인해 주세요.';
    상태메시지('AI 보고서 생성에 실패했습니다.');
  }
}

function 복사용텍스트생성() {
  if (!현재보고서) {
    return '';
  }

  const 줄들 = [
    현재보고서.제목 ? `## ${현재보고서.제목}` : '',
    `- 생성 방식: ${현재보고서.생성방식}`,
    `- 작성일: ${현재보고서.작성일}`,
    `- 생성 시각: ${현재보고서.생성시각}`,
    '',
    현재보고서.전체텍스트,
    '',
    '## 업무 현황 요약표',
    표텍스트생성(현재보고서.요약표)
  ];
  return 줄들.join('\n');
}

function 다운로드텍스트생성() {
  return 복사용텍스트생성();
}

async function 보고서복사() {
  const 텍스트 = 복사용텍스트생성().trim();
  if (!텍스트) {
    상태메시지('복사할 보고서가 아직 없습니다.');
    return;
  }

  try {
    await navigator.clipboard.writeText(텍스트);
    상태메시지('요약표와 본문을 클립보드에 복사했습니다.');
  } catch (오류) {
    상태메시지('브라우저 권한 때문에 복사에 실패했습니다.');
  }
}

function TXT다운로드() {
  const 텍스트 = 다운로드텍스트생성().trim();
  if (!텍스트 || !현재보고서) {
    상태메시지('다운로드할 보고서가 아직 없습니다.');
    return;
  }

  const blob = new Blob([텍스트], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 현재보고서.파일명 || 파일명생성(작성일입력.value || 오늘날짜문자열());
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  상태메시지('TXT 파일로 다운로드했습니다.');
}

function APIKey저장() {
  const 값 = apiKey입력.value.trim();
  if (!값) {
    상태메시지('저장할 API Key가 비어 있습니다.');
    return;
  }

  localStorage.setItem(API_KEY_STORAGE_KEY, 값);
  apiKey입력.value = '';
  apiKey상태업데이트();
  상태메시지('API Key를 저장했습니다.');
}

function APIKey삭제() {
  localStorage.removeItem(API_KEY_STORAGE_KEY);
  apiKey입력.value = '';
  apiKey상태업데이트();
  상태메시지('API Key를 삭제했습니다.');
}

async function 샘플데이터불러오기() {
  상태메시지('샘플 파일을 불러오는 중입니다.');

  const [메신저결과, JIRA결과] = await Promise.allSettled([
    fetch('messenger_chat_sample.txt').then((응답) => {
      if (!응답.ok) {
        throw new Error('메신저 샘플을 읽지 못했습니다.');
      }
      return 응답.text();
    }),
    fetch('jira_task_sample.csv').then((응답) => {
      if (!응답.ok) {
        throw new Error('JIRA 샘플을 읽지 못했습니다.');
      }
      return 응답.text();
    })
  ]);

  메신저입력.value = 메신저결과.status === 'fulfilled' ? 메신저결과.value : 샘플_메신저_대체값;
  jira입력.value = JIRA결과.status === 'fulfilled' ? JIRA결과.value : 샘플_JIRA_대체값;

  const 성공 = 메신저결과.status === 'fulfilled' && JIRA결과.status === 'fulfilled';
  상태메시지(성공 ? '샘플 데이터를 불러왔습니다.' : '일부 샘플 파일을 직접 읽지 못해 대체 예시를 넣었습니다.');
}

function 초기화() {
  작성일입력.value = 오늘날짜문자열();
  apiKey입력.value = '';
  메신저입력.value = '';
  jira입력.value = '';
  현재보고서 = null;
  apiKey상태업데이트();
  보고서방식메시지('보고서 생성 방식: 대기 중');
  상태메시지('입력값과 결과를 초기화했습니다.');
  보고서제목표시.textContent = '보고서 제목: 아직 생성되지 않음';
  초기표시();
}

작성일입력.value = 오늘날짜문자열();
보고서방식메시지('보고서 생성 방식: 대기 중');
apiKey상태업데이트();
초기표시();

샘플불러오기버튼.addEventListener('click', 샘플데이터불러오기);
로컬생성버튼.addEventListener('click', 로컬보고서생성);
ai생성버튼.addEventListener('click', ai보고서생성);
복사버튼.addEventListener('click', 보고서복사);
다운로드버튼.addEventListener('click', TXT다운로드);
초기화버튼.addEventListener('click', 초기화);
apiKey저장버튼.addEventListener('click', APIKey저장);
apiKey삭제버튼.addEventListener('click', APIKey삭제);
