# UI Component Library — RENACER MUSIC ACADEMY

All reusable design system components live in `src/components/ui/` and are exported from `src/components/ui/index.ts`. Components are shared across both the public institutional website and all four private dashboards without duplication.

## Component Catalog (28 Components)

| Component | File | Key Variants / Props |
| --- | --- | --- |
| **Button** | `Button.tsx` | `variant`: `primary`, `gold`, `secondary`, `outline`, `ghost`, `danger`; `size`: `sm`, `md`, `lg`; `isLoading`, `leftIcon`, `rightIcon`, `fullWidth` |
| **Input** | `Input.tsx` | `hasError`, standard HTML input attributes, gold focus ring |
| **Textarea** | `Textarea.tsx` | `hasError`, vertical resize, consistent focus/disabled styling |
| **Select** | `Select.tsx` | `options`, `placeholder`, `hasError`, custom chevron indicator |
| **Checkbox** | `Checkbox.tsx` | `label`, `description`, accessible linked `id` |
| **RadioGroup** | `RadioGroup.tsx` | `options`, `orientation` (`vertical` \| `horizontal`), gold-tinted active border |
| **FormField** | `FormField.tsx` | `label`, `required`, `hint`, `error` (`role="alert"`) |
| **Badge** | `Badge.tsx` | `variant`: `default`, `gold`, `dark`, `success`, `warning`, `error`, `info` |
| **Alert** | `Alert.tsx` | `variant`: `info`, `success`, `warning`, `error`, `gold`; optional `title` and `onDismiss` |
| **DropdownMenu** | `DropdownMenu.tsx` | Click-outside & `Escape` dismissal, links or button actions, `align` (`left` \| `right`) |
| **Tabs** | `Tabs.tsx` | Accessible `tablist`/`tab`/`tabpanel`, optional count badges, gold active indicator |
| **Modal** | `Modal.tsx` | `size`: `sm`, `md`, `lg`; backdrop click & `Escape` close, scroll lock, optional `footer` |
| **ConfirmDialog** | `ConfirmDialog.tsx` | Composes `Modal` + `Button`; supports standard and `destructive` actions |
| **Table** | `Table.tsx` | Typed generic `TableColumn<T>[]`, horizontal scroll wrapper, empty fallback row |
| **Pagination** | `Pagination.tsx` | Previous/next controls, active page highlight, `aria-current="page"` |
| **Card** | `Card.tsx` | `variant`: `default`, `ivory`, `dark`; `padding`: `none`, `sm`, `md`, `lg`; `CardHeader`, `CardTitle` |
| **StatCard** | `StatCard.tsx` | `label`, `value`, `helper`, `icon`, optional gold `accent` border |
| **Breadcrumbs** | `Breadcrumbs.tsx` | `items: BreadcrumbItem[]`, semantic `<nav aria-label="Breadcrumb">` |
| **Tooltip** | `Tooltip.tsx` | Hover & focus triggered, `position`: `top` \| `bottom` |
| **LoadingState** | `LoadingState.tsx` | `variant`: `spinner` \| `skeleton`, customizable status label |
| **EmptyState** | `EmptyState.tsx` | `title`, `description`, optional `icon` and `action` |
| **ErrorState** | `ErrorState.tsx` | `role="alert"`, optional `onRetry` callback |
| **Avatar** | `Avatar.tsx` | Image or initials fallback; `size`: `sm`, `md`, `lg`; `tone`: `dark`, `gold`, `ivory` |
| **ProgressBar** | `ProgressBar.tsx` | `value`, `max`, `label`, `showPercentage`, `tone`: `gold`, `charcoal`, `success` |
| **StatusIndicator** | `StatusIndicator.tsx` | `status`: `active`, `pending`, `warning`, `inactive`, `error`; paired with text label |
| **Notifications** | `NotificationToast.tsx` | `NotificationProvider` + `useNotifications()` hook for non-blocking toast alerts |
| **PageHeader** | `PageHeader.tsx` | `eyebrow`, `title`, `description`, `breadcrumbs`, `actions`, `variant`: `light` \| `dark` |
| **SectionHeader** | `SectionHeader.tsx` | `eyebrow`, `title`, `description`, `align`: `left` \| `center`, optional `action` |

## Interaction Guidelines

- Every visible control provides real frontend interaction (validation feedback, modal/dialog transitions, dropdowns, tabs, notifications, or sidebar state).
- Any action requiring future Firebase or business logic explicitly informs the user via an `Alert`, `Modal`, or `NotificationToast` that backend implementation is pending.
