# Sirius

서버 없는 시리우스 관측 대시보드. Vanilla JavaScript + Vite + Astronomy Engine + WMM2025(magvar). 외부 API, 런타임 CDN, 데이터베이스 없음.

## 실행

Node.js 22.12+ 권장.

```sh
npm install
npm test
npm run dev
npm run build
npm run preview
```

`dist/`가 배포 결과입니다. 의존성 설치 및 최초 빌드는 인터넷 연결 필요. 최초 온라인 방문에서 서비스 워커의 설치와 캐시 완료 후 오프라인 사용 가능. localhost 또는 HTTPS에서 위치/센서 권한을 요청합니다. `file://`로 열지 마세요.

## GitHub Pages

새 `sirius` 레포를 만들고 전체 파일(숨김 파일 포함)을 main 브랜치에 올리세요. Settings → Pages → Build and deployment → Source → GitHub Actions. 포함된 워크플로를 실행하면 됩니다. `base: './'`라서 프로젝트 하위 경로 및 커스텀 도메인에서 사용 가능합니다. 첫 npm install 후 package-lock.json을 커밋하고 워크플로의 npm install을 npm ci로 변경하는 것을 권장합니다.

## 계산 및 센서

- J2000 시리우스 좌표, 고유운동(직선 근사), 거리. Astronomy Engine의 관측자 기준 좌표, 세차/장동, 광행차, 시차 계산 기능을 사용합니다. 시선속도에 따른 거리 변화 및 최신 IERS EOP는 별도 반영하지 않습니다.
- 고도 5° 이상에서 선택적으로 표준 굴절 모델을 사용합니다. 그래프 및 출몰은 기하학적 위치(고도 0° 교차)입니다. 상중 시각과 최대 고도도 기하학적 값입니다. 실제 관측 가능 여부는 기상, 장애물 및 태양의 밝기에 좌우됩니다.
- GPS 고도는 해발고도와 일치하지 않을 수 있습니다. 직접 입력으로 보정 가능. 위치 저장은 선택 사항입니다.
- iOS webkitCompassHeading 및 절대 방향 이벤트 지원을 시도합니다. 세로·수평 자세만 지원합니다. 자북/진북 기준은 기기별로 차이가 있을 수 있으므로 체크박스로 변경 가능합니다. 자북은 WMM2025 자기편각을 더해 진북으로 환산합니다. 모델 유효 기간 이후 보정 안내를 중단합니다. 센서 오차, 주변 자석 및 기기의 구현 차이는 보정할 수 없습니다.
- 날짜/시각은 기기의 현지 시간대와 시스템 시계를 따릅니다. 센서 자기편각은 현재 시점 기준입니다.
- 정적 호스팅은 필요하나 계산 서버는 없습니다. 설치 이후 캐시가 유지되는 경우 오프라인 작동합니다. OS 자체의 위치 서비스는 기기 설정에 따라 네트워크를 사용할 수 있습니다.

참고: https://github.com/cosinekitty/astronomy · https://www.npmjs.com/package/magvar · https://www.ncei.noaa.gov/products/world-magnetic-model · https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static

검증 상태: 작성 환경에서 npm registry 연결 불가로 실제 의존성 설치·번들 빌드·iOS 실기기 테스트는 미완료. `node --check`로 JS 구문을 점검했으며, 통합 테스트는 설치 후 실행하도록 포함했습니다.
