// 지오펜스 백그라운드 작업은 컴포넌트 밖, 가장 먼저 정의해야 한다 (앱이 백그라운드에서 깨어날 때 화면 없이 이 파일만 실행됨)
import './src/geofence/task';

import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
