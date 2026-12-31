import { lazy } from 'react';

export default {
  slug: 'trucheterie-designer',
  aliases: ['TrucheterieDesigner'],
  group: 'designer-workbenches',
  label: 'TrucheterieDesigner',
  description: 'Design Trucheterie fields',
  Component: lazy(() => import('./TrucheterieDesignerPage')),
};
