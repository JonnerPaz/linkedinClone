import { describe, expect, it } from 'vitest';
import {
  FILE_ACCEPT_ATTRIBUTE,
  describeFile,
  formatFileName,
  formatFileSize,
  isAllowedFile,
  resolveFileType,
  validateFile,
} from '../../src/lib/client/fileValidation';

const PDF = 'application/pdf';
const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function file(name: string, size = 1024, type = '') {
  return { name, size, type };
}

describe('fileValidation', () => {
  describe('validateFile', () => {
    it('acepta PDF, DOC y DOCX dentro del límite', () => {
      expect(validateFile(file('cv.pdf', 2048, PDF))).toBeNull();
      expect(
        validateFile(file('cv.doc', 2048, 'application/msword'))
      ).toBeNull();
      expect(validateFile(file('cv.docx', 2048, DOCX))).toBeNull();
    });

    it('usa la extensión cuando el navegador no informa el MIME', () => {
      expect(validateFile(file('cv.PDF', 2048, ''))).toBeNull();
      expect(validateFile(file('cv.docx', 2048))).toBeNull();
    });

    it('rechaza la ausencia de archivo', () => {
      expect(validateFile(null)).toContain('Selecciona un archivo');
      expect(validateFile(undefined)).toContain('Selecciona un archivo');
    });

    it('rechaza extensiones no permitidas', () => {
      expect(validateFile(file('foto.png', 2048))).toContain('extensión');
      expect(validateFile(file('notas.txt', 2048))).toContain('extensión');
      expect(validateFile(file('sin-extension', 2048))).toContain('extensión');
    });

    it('rechaza MIME no permitido aunque la extensión sea válida', () => {
      expect(validateFile(file('cv.pdf', 2048, 'image/png'))).toContain(
        'Tipo de archivo no permitido'
      );
    });

    it('rechaza archivos vacíos y mayores a 5 MB', () => {
      expect(validateFile(file('cv.pdf', 0, PDF))).toContain('vacío');
      expect(validateFile(file('cv.pdf', 5 * 1024 * 1024, PDF))).toBeNull();
      expect(validateFile(file('cv.pdf', 5 * 1024 * 1024 + 1, PDF))).toContain(
        '5 MB'
      );
    });
  });

  it('isAllowedFile refleja el resultado de validateFile', () => {
    expect(isAllowedFile(file('cv.pdf', 10, PDF))).toBe(true);
    expect(isAllowedFile(file('cv.exe', 10))).toBe(false);
  });

  it('resolveFileType prioriza el MIME informado y cae a la extensión', () => {
    expect(resolveFileType(file('cv.pdf', 1, 'application/x-custom'))).toBe(
      'application/x-custom'
    );
    expect(resolveFileType(file('cv.docx'))).toBe(DOCX);
    expect(resolveFileType(file('cv.txt'))).toBe('');
  });

  it('expone el atributo accept con las extensiones permitidas', () => {
    expect(FILE_ACCEPT_ATTRIBUTE).toBe('.pdf,.doc,.docx');
  });

  describe('formatFileSize', () => {
    it('formatea B, KB y MB con coma decimal', () => {
      expect(formatFileSize(0)).toBe('0 B');
      expect(formatFileSize(512)).toBe('512 B');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(148200)).toBe('144,7 KB');
      expect(formatFileSize(5 * 1024 * 1024)).toBe('5 MB');
      expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1,5 MB');
    });

    it('trata valores inválidos como 0 B', () => {
      expect(formatFileSize(-5)).toBe('0 B');
      expect(formatFileSize(Number.NaN)).toBe('0 B');
    });
  });

  describe('formatFileName', () => {
    it('no modifica nombres cortos', () => {
      expect(formatFileName('cv.pdf')).toBe('cv.pdf');
    });

    it('acorta nombres largos conservando la extensión', () => {
      const result = formatFileName('a'.repeat(80) + '.pdf', 20);
      expect(result).toHaveLength(20);
      expect(result.endsWith('….pdf')).toBe(true);
    });
  });

  it('describeFile combina nombre y tamaño', () => {
    expect(describeFile(file('cv.pdf', 148200, PDF))).toBe('cv.pdf (144,7 KB)');
  });
});
