// 지오펜스 로직 테스트용 가짜 네이티브 모듈 (expo-location·notifications·secure-store·async-storage·task-manager·react-native)
export const world = {
  appState: 'background',
  bgGranted: true,
  notifGranted: true,
  position: { latitude: 37.5446, longitude: 127.0559 },
  geofence: null, // 등록된 regions 또는 null
  tasks: {},
  scheduled: [],
  secure: {},
  async: {},
};

// expo-location
export const PermissionStatus = { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' };
export const GeofencingEventType = { Enter: 1, Exit: 2 };
export const Accuracy = { Balanced: 3, High: 4 };
export const getBackgroundPermissionsAsync = async () => ({ status: world.bgGranted ? 'granted' : 'denied', granted: world.bgGranted });
export const getLastKnownPositionAsync = async () => ({ coords: { ...world.position } });
export const getCurrentPositionAsync = async () => ({ coords: { ...world.position } });
export const startGeofencingAsync = async (_task, regions) => { world.geofence = regions; };
export const stopGeofencingAsync = async () => { world.geofence = null; };
export const hasStartedGeofencingAsync = async () => world.geofence != null;

// expo-task-manager
export const defineTask = (name, fn) => { world.tasks[name] = fn; };

// expo-notifications
export const AndroidImportance = { HIGH: 6 };
export const setNotificationChannelAsync = async () => null;
export const getPermissionsAsync = async () => ({ granted: world.notifGranted });
export const scheduleNotificationAsync = async (req) => { world.scheduled.push(req); return req.identifier; };

// expo-secure-store
export const getItemAsync = async (k) => world.secure[k] ?? null;
export const setItemAsync = async (k, v) => { world.secure[k] = v; };
export const deleteItemAsync = async (k) => { delete world.secure[k]; };

// async-storage (default export)
const AsyncStorage = {
  getItem: async (k) => world.async[k] ?? null,
  setItem: async (k, v) => { world.async[k] = v; },
  removeItem: async (k) => { delete world.async[k]; },
};
export default AsyncStorage;

// react-native
export const Platform = { OS: 'android' };
export const AppState = { get currentState() { return world.appState; } };
