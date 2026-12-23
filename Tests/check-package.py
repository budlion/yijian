"""Check an Apple bundle or debug APK against this checkout's offline resources."""
from pathlib import Path
import argparse
import os
import plistlib
import re
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('package', type=Path)
args = parser.parse_args()
package = args.package
project = (root / 'project.yml').read_text()


def setting(name):
    match = re.search(r'^\s*' + name + r':\s+(\S+)', project, re.M)
    if not match:
        raise ValueError(f'Missing project setting {name}')
    return match.group(1)


expected = (setting('PRODUCT_BUNDLE_IDENTIFIER'), setting('MARKETING_VERSION'),
            setting('CURRENT_PROJECT_VERSION'))
files = {p.relative_to(root / 'Web').as_posix(): p for p in (root / 'Web').rglob('*')
         if p.is_file() and not p.name.startswith('.')}
if 'index.html' not in files:
    raise ValueError('Missing Web/index.html')


def verify(identity, read):
    if identity != expected:
        raise ValueError(f'Expected {expected}, found {identity}')
    for name, src in sorted(files.items()):
        if src.read_bytes() != read(name):
            raise ValueError(f'Packaged asset differs from source: {name}')
    print(f'OK {package.name} {identity} · {len(files)} offline files verified')


if package.suffix == '.apk':
    tools = Path(os.environ['ANDROID_HOME']) / 'build-tools' / '35.0.0'
    subprocess.run([tools / 'apksigner', 'verify', '--verbose', package], check=True)
    metadata = subprocess.check_output([tools / 'aapt2', 'dump', 'badging', package], text=True)
    attrs = dict(re.findall(r"(\w+)='([^']+)'", metadata.splitlines()[0]))
    with zipfile.ZipFile(package) as apk:
        if apk.getinfo('classes.dex').file_size == 0:
            raise ValueError('Empty DEX')
        verify((attrs['name'], attrs['versionName'], attrs['versionCode']),
               lambda name: apk.read('assets/' + name))
else:
    mac = (package / 'Contents').is_dir()
    base = package / 'Contents' if mac else package
    resources = base / 'Resources' if mac else base
    info = plistlib.loads((base / 'Info.plist').read_bytes())
    if info.get('ITSAppUsesNonExemptEncryption') is not False:
        raise ValueError('Check the export compliance declaration for this offline build')
    if mac and info.get('LSApplicationCategoryType') != 'public.app-category.board-games':
        raise ValueError('Missing board game category in the Mac bundle')
    if mac:
        # CI builds unsigned bundles. Also check the actual signed permissions
        # when testing the Mac app that will be installed.
        source = plistlib.loads((root / 'Apple/YijianMac.entitlements').read_bytes())
        grants = [('source', source)]
        if (base / '_CodeSignature/CodeResources').is_file():
            result = subprocess.check_output(['codesign', '-d', '--entitlements', '-', '--xml', package],
                                             stderr=subprocess.PIPE)
            if not result:
                raise ValueError('Unable to read the signed Mac entitlements')
            grants.append(('signature', plistlib.loads(result)))
        for label, entitlements in grants:
            for key in ('com.apple.security.app-sandbox', 'com.apple.security.network.client'):
                if entitlements.get(key) is not True:
                    raise ValueError(f'Missing Mac WebKit entitlement in {label}: {key}')
    binary = (base / 'MacOS' if mac else base) / info['CFBundleExecutable']
    if not os.access(binary, os.X_OK):
        raise ValueError(f'No executable {binary}')
    verify((info['CFBundleIdentifier'], info['CFBundleShortVersionString'],
            str(info['CFBundleVersion'])), lambda name: (resources / 'Web' / name).read_bytes())
