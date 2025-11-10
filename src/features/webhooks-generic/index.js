/**
 * Generic Webhooks Feature Module
 * Exports all components and hooks for the standalone webhook integration system
 */

// Components
export { default as GenericWebhookCard } from './components/GenericWebhookCard';
export { default as GenericWebhookDashboard } from './components/GenericWebhookDashboard';
export { default as WebhookList } from './components/WebhookList';
export { default as WebhookForm } from './components/WebhookForm';
export { default as WebhookTestPanel } from './components/WebhookTestPanel';

// Hooks
export { default as useGenericWebhooks } from './hooks/useGenericWebhooks';
