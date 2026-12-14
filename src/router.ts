import { createRouter, createWebHistory } from 'vue-router'
import LoginView from './views/LoginView.vue'
import RegisterView from './views/RegisterView.vue'
import ChatView from './views/ChatView.vue'

const routes = [
  { path: '/', redirect: '/agri/welcome' },
  { path: '/login', name: 'Login', component: LoginView },
  { path: '/register', name: 'Register', component: RegisterView },
  { path: '/chat', name: 'Chat', component: ChatView, meta: { requiresAuth: true } },
  { 
    path: '/imaging', 
    redirect: '/imaging/map',
    meta: { requiresAuth: true } 
  },
  { 
    path: '/imaging/map', 
    name: 'SatelliteMap', 
    component: () => import('./views/ImagingView.vue'), 
    meta: { requiresAuth: true } 
  },
  { 
    path: '/imaging/fields', 
    name: 'FieldManagement', 
    component: () => import('./views/FieldManagement.vue'), 
    meta: { requiresAuth: true } 
  },
  { 
    path: '/imaging/parcel-timeline', 
    name: 'ParcelTimeline', 
    component: () => import('./views/ParcelTimelineView.vue'), 
    meta: { requiresAuth: true } 
  },
  { 
    path: '/imaging/location', 
    redirect: '/imaging/map'
  },
  {
    path: '/agri',
    redirect: '/agri/welcome',
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/welcome',
    name: 'AgriWelcome',
    component: () => import('./views/agri/WelcomeView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/overview',
    name: 'AgriOverview',
    component: () => import('./views/agri/OverviewView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/trials',
    name: 'AgriTrials',
    component: () => import('./views/agri/TrialsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/trials/:trialId',
    name: 'AgriWorkbench',
    component: () => import('./views/agri/WorkbenchView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/weather',
    name: 'AgriWeather',
    component: () => import('./views/agri/WeatherView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/soil',
    name: 'AgriSoil',
    component: () => import('./views/agri/SoilView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/geo',
    name: 'AgriGeo',
    component: () => import('./views/agri/GeoView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/agri/germplasm',
    name: 'AgriGermplasm',
    component: () => import('./views/agri/GermplasmView.vue'),
    meta: { requiresAuth: true }
  },
  { path: '/:pathMatch(.*)*', redirect: '/agri/welcome' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Navigation guard
router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('phenomics_token')
  if (to.meta.requiresAuth && !token) {
    next('/login')
  } else if ((to.name === 'Login' || to.name === 'Register') && token) {
    next('/agri/welcome')
  } else {
    next()
  }
})

export default router
