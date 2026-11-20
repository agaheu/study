import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/', name: 'ozet', component: () => import('./pages/Ozet.vue'), meta: { title: 'Özet' } },
  { path: '/piyasa', name: 'piyasa', component: () => import('./pages/Piyasa.vue'), meta: { title: 'Piyasa' } },
  { path: '/kurslar', name: 'kurslar', component: () => import('./pages/Kurslar.vue'), meta: { title: 'Kurslar' } },
  { path: '/seviye', name: 'seviye', component: () => import('./pages/Seviye.vue'), meta: { title: 'Seviye Tespiti' } },
  { path: '/mufredat', name: 'mufredat', component: () => import('./pages/Mufredat.vue'), meta: { title: 'Müfredat' } },
  {
    path: '/modul/:id(\\d+)',
    name: 'modul',
    component: () => import('./pages/Modul.vue'),
    props: true,
    meta: { title: 'Modül' },
  },
  {
    path: '/lab',
    component: () => import('./pages/Lab.vue'),
    children: [
      { path: '', redirect: '/lab/sql' },
      {
        path: 'teshis/:moduleId(\\d+)?',
        name: 'lab-teshis',
        component: () => import('./pages/LabTeshis.vue'),
        props: true,
        meta: { title: 'Teşhis' },
      },
      {
        path: 'sql/:taskId?',
        name: 'lab-sql',
        component: () => import('./pages/LabSql.vue'),
        props: true,
        meta: { title: 'SQL Sandbox' },
      },
      { path: 'quiz', name: 'lab-quiz', component: () => import('./pages/LabQuiz.vue'), meta: { title: 'Quiz' } },
      {
        path: 'flashcard',
        name: 'lab-flashcard',
        component: () => import('./pages/LabFlashcard.vue'),
        meta: { title: 'Flashcard' },
      },
      { path: 'mock', name: 'lab-mock', component: () => import('./pages/LabMock.vue'), meta: { title: 'Mock Mülakat' } },
      {
        path: 'python/:exId?',
        name: 'lab-python',
        component: () => import('./pages/LabPython.vue'),
        props: true,
        meta: { title: 'Python' },
      },
      {
        path: 'tekrar',
        name: 'lab-tekrar',
        component: () => import('./pages/LabTekrar.vue'),
        meta: { title: 'Haftalık tekrar' },
      },
      {
        path: 'promptlar',
        name: 'lab-promptlar',
        component: () => import('./pages/LabPromptlar.vue'),
        meta: { title: 'Promptlar' },
      },
    ],
  },
  { path: '/program', name: 'program', component: () => import('./pages/Program.vue'), meta: { title: 'Program' } },
  { path: '/ilerleme', name: 'ilerleme', component: () => import('./pages/Ilerleme.vue'), meta: { title: 'İlerleme' } },
  { path: '/kaynaklar', name: 'kaynaklar', component: () => import('./pages/Kaynaklar.vue'), meta: { title: 'Kaynaklar' } },
  { path: '/:rest(.*)*', redirect: '/' },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: (to, _from, saved) => saved ?? (to.hash ? { el: to.hash } : { top: 0 }),
});

router.afterEach((to) => {
  const t = to.meta.title as string | undefined;
  document.title = t ? `${t} · Veri Kariyeri Hazırlık Merkezi` : 'Veri Kariyeri Hazırlık Merkezi';
});
