/** Where the page of a project is: "DocChat RAG" is at /projects/docchat-rag. */
export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
