export enum Role {
  ADMIN = 'admin',
  SUPERVISOR = 'port_supervisor',
  DISPATCHER = 'port_dispatcher',
  OPERATOR = 'terminal_operator',
  GATE_OPERATOR = 'gate_operator',
  WAREHOUSE = 'yard_operator',
  DOCUMENTS = 'documents_officer',
  CLIENT = 'client',
  VIEWER = 'viewer',
}

export const ALL_ROLES = Object.values(Role);
