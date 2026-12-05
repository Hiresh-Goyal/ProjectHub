import { createBrowserRouter } from 'react-router';
import { PublicOnly, RequireAdmin, RequireAuth, RequireWorkspace } from '@/auth/guards';
import { NotFoundPage, RouteError } from '@/pages/system/error-pages';

/**
 * Every page is code-split. The landing page and the signed-in app share no heavy code, so a
 * first-time visitor downloads only what they see.
 */
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    // What shows while the first page's code is downloading. Blank on purpose, so a fast connection never sees a flash.
    hydrateFallbackElement: (
      <div role="status" className="min-h-dvh">
        <span className="sr-only">Loading</span>
      </div>
    ),
    children: [
      {
        path: '/',
        lazy: () => import('@/pages/landing/landing-page').then((m) => ({ Component: m.LandingPage })),
      },
      {
        element: <PublicOnly />,
        children: [
          { path: '/login', lazy: () => import('@/pages/auth/login-page').then((m) => ({ Component: m.LoginPage })) },
          { path: '/register', lazy: () => import('@/pages/auth/register-page').then((m) => ({ Component: m.RegisterPage })) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/onboarding',
            lazy: () => import('@/pages/onboarding/onboarding-page').then((m) => ({ Component: m.OnboardingPage })),
          },
          {
            element: <RequireWorkspace />,
            children: [
              {
                path: '/app',
                lazy: () => import('@/components/layout/app-shell').then((m) => ({ Component: m.AppShell })),
                children: [
                  { index: true, lazy: () => import('@/pages/dashboard/dashboard-page').then((m) => ({ Component: m.DashboardPage })) },
                  { path: 'projects', lazy: () => import('@/pages/projects/projects-page').then((m) => ({ Component: m.ProjectsPage })) },
                  {
                    path: 'projects/:projectId',
                    lazy: () => import('@/pages/projects/project-detail-page').then((m) => ({ Component: m.ProjectDetailPage })),
                  },
                  { path: 'tasks', lazy: () => import('@/pages/tasks/my-tasks-page').then((m) => ({ Component: m.MyTasksPage })) },
                  { path: 'assistant', lazy: () => import('@/pages/assistant/assistant-page').then((m) => ({ Component: m.AssistantPage })) },
                  { path: 'team', lazy: () => import('@/pages/team/team-page').then((m) => ({ Component: m.TeamPage })) },
                  { path: 'settings', lazy: () => import('@/pages/settings/settings-page').then((m) => ({ Component: m.SettingsPage })) },
                  {
                    element: <RequireAdmin />,
                    children: [
                      { path: 'admin', lazy: () => import('@/pages/admin/admin-page').then((m) => ({ Component: m.AdminPage })) },
                      {
                        path: 'admin/companies/:companyId',
                        lazy: () => import('@/pages/admin/company-detail-page').then((m) => ({ Component: m.CompanyDetailPage })),
                      },
                    ],
                  },
                  { path: '*', element: <NotFoundPage embedded /> },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
