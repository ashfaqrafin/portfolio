/* How a project's room in the house can be furnished (`room:` in its file).
   Shared by the schema (server) and the house (client), so the client bundle
   never pulls in zod. A project that doesn't say gets one by its place. */

export const ROOMS = ["workshop", "newsroom", "council", "cafe", "atelier", "library"] as const;
export type RoomKind = (typeof ROOMS)[number];

/** the furnishing of the project in this place, when its file doesn't say */
export const roomFor = (index: number, room?: RoomKind): RoomKind => room ?? ROOMS[index % ROOMS.length];
