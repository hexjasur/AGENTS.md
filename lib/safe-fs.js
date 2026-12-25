import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

/** Hashes text the same way on every platform, so a CRLF checkout is not seen as an edit. */
export function hashText(content) {
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
  if (buffer.includes(0)) return sha256(buffer);
  return sha256(buffer.toString('utf8').replace(/\r\n/g, '\n'));
}

export async function statOrNull(target) {
  try {
    return await lstat(target);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
}

/** True for a regular file, false when missing. Anything else, including a symlink, is refused. */
export async function isRegularFile(target) {
  const info = await statOrNull(target);
  if (!info) return false;
  if (info.isSymbolicLink() || !info.isFile()) {
    throw new Error(`Refusing to touch ${target}: expected a regular file, not a symbolic link or directory.`);
  }
  return true;
}

/** True for a real directory, false when missing. Anything else, including a symlink, is refused. */
export async function isRegularDirectory(target) {
  const info = await statOrNull(target);
  if (!info) return false;
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error(`Refusing to touch ${target}: expected a regular directory, not a symbolic link or file.`);
  }
  return true;
}

/** Checks every segment of root/relative, so no parent directory can redirect a write. */
export async function assertSafeDirectory(root, relative) {
  let current = root;
  for (const segment of relative.split('/')) {
    current = path.join(current, segment);
    if (!(await isRegularDirectory(current))) return false;
  }
  return true;
}

/** Relative POSIX paths of every file below a directory, sorted. Symlinks are refused. */
export async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(path.join(directory, prefix), { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(directory, relative));
    else if (entry.isFile()) files.push(relative);
    else throw new Error(`Refusing to read ${path.join(directory, relative)}: only regular files and directories are supported.`);
  }
  return files.sort();
}

/** One hash for a directory: file names and contents, independent of line endings and platform. */
export async function hashDirectory(directory) {
  const lines = [];
  for (const file of await listFiles(directory)) {
    lines.push(`${file}\0${hashText(await readFile(path.join(directory, file)))}\n`);
  }
  return sha256(lines.join(''));
}

export async function writeFileAtomic(target, content) {
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, content, { flag: 'wx' });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** Copies source over target. The old directory is restored if the swap fails. */
export async function replaceDirectory(source, target) {
  const suffix = `.${process.pid}.tmp`;
  const incoming = path.join(path.dirname(target), `.incoming-${path.basename(target)}${suffix}`);
  const outgoing = path.join(path.dirname(target), `.outgoing-${path.basename(target)}${suffix}`);
  try {
    for (const file of await listFiles(source)) {
      const destination = path.join(incoming, file);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, await readFile(path.join(source, file)));
    }
    const exists = await isRegularDirectory(target);
    if (exists) await rename(target, outgoing);
    try {
      await rename(incoming, target);
    } catch (error) {
      if (exists) await rename(outgoing, target);
      throw error;
    }
    await rm(outgoing, { recursive: true, force: true });
  } finally {
    await rm(incoming, { recursive: true, force: true });
  }
}

export async function removeIfEmpty(directory) {
  const info = await statOrNull(directory);
  if (!info?.isDirectory() || (await readdir(directory)).length > 0) return false;
  await rm(directory, { recursive: true });
  return true;
}
