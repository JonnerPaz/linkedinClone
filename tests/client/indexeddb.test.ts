import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AttachmentStorageError,
  createAttachmentStore,
} from '../../src/lib/client/indexeddb';
import {
  createFakeIndexedDb,
  type FakeIndexedDb,
} from '../helpers/fakeIndexedDb';

function pdf(name = 'cv.pdf', content = 'contenido del cv') {
  return new File([content], name, { type: 'application/pdf' });
}

describe('attachment store (IndexedDB)', () => {
  let fake: FakeIndexedDb;

  beforeEach(() => {
    fake = createFakeIndexedDb();
  });

  it('guarda un archivo y devuelve solo su metadata', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });
    const file = pdf();

    const meta = await store.save(file);

    expect(meta.id.length).toBeGreaterThan(0);
    expect(meta).toEqual({
      id: meta.id,
      name: 'cv.pdf',
      size: file.size,
      type: 'application/pdf',
    });
  });

  it('recupera el blob guardado por id', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });
    const meta = await store.save(pdf('cv.pdf', 'hola'));

    const stored = await store.get(meta.id);

    expect(stored?.name).toBe('cv.pdf');
    expect(await stored?.blob.text()).toBe('hola');
  });

  it('infiere el MIME desde la extensión si el navegador no lo informa', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });

    const meta = await store.save(new File(['x'], 'cv.docx'));
    const stored = await store.get(meta.id);

    expect(meta.type).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    expect(stored?.blob.type).toBe(meta.type);
  });

  it('has indica si existe sin leer el contenido', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });
    const meta = await store.save(pdf());

    expect(await store.has(meta.id)).toBe(true);
    expect(await store.has('no-existe')).toBe(false);
  });

  it('get devuelve null si el archivo no existe', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });

    expect(await store.get('no-existe')).toBeNull();
  });

  it('delete borra el archivo y no falla si ya no existe', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });
    const meta = await store.save(pdf());

    await store.delete(meta.id);
    await store.delete(meta.id);

    expect(await store.has(meta.id)).toBe(false);
  });

  it('conserva los archivos al crear otro store (recarga del navegador)', async () => {
    const first = createAttachmentStore({ indexedDB: fake.factory });
    const meta = await first.save(pdf('cv.pdf', 'persistente'));

    const reloaded = createAttachmentStore({ indexedDB: fake.factory });
    const stored = await reloaded.get(meta.id);

    expect(await stored?.blob.text()).toBe('persistente');
  });

  it('open abre el blob guardado con su nombre', async () => {
    const openBlob = vi.fn();
    const store = createAttachmentStore({ indexedDB: fake.factory, openBlob });
    const meta = await store.save(pdf('cv-ana.pdf', 'abrir'));

    await store.open(meta.id);

    expect(openBlob).toHaveBeenCalledTimes(1);
    const [blob, name] = openBlob.mock.calls[0];
    expect(name).toBe('cv-ana.pdf');
    expect(await blob.text()).toBe('abrir');
  });

  it('open falla con NOT_FOUND si el archivo falta en este navegador', async () => {
    const openBlob = vi.fn();
    const store = createAttachmentStore({ indexedDB: fake.factory, openBlob });

    await expect(store.open('att-demo-001')).rejects.toMatchObject({
      name: 'AttachmentStorageError',
      code: 'NOT_FOUND',
    });
    expect(openBlob).not.toHaveBeenCalled();
  });

  it('informa UNAVAILABLE cuando el navegador no soporta IndexedDB', async () => {
    const store = createAttachmentStore({ indexedDB: null });

    const error = await store.has('cualquiera').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AttachmentStorageError);
    expect(error).toMatchObject({ code: 'UNAVAILABLE' });
  });

  it('informa QUOTA_EXCEEDED cuando no hay espacio para guardar', async () => {
    const store = createAttachmentStore({ indexedDB: fake.factory });
    fake.failNextWrite(new DOMException('lleno', 'QuotaExceededError'));

    await expect(store.save(pdf())).rejects.toMatchObject({
      code: 'QUOTA_EXCEEDED',
    });
  });
});
