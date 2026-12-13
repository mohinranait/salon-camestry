import { PageHeading } from '@/components/admin/common';
import { CollectionManager } from '@/components/admin/collection-manager';
import { suiteFields } from '@/lib/collections';
import { getRawSettings, getSuites } from '@/lib/server/data';

export default async function SuitesPage() {
  const [suites, settings] = await Promise.all([getSuites(false), getRawSettings()]);
  const total = suites.reduce((sum, s) => sum + s.count, 0);
  const fields = suiteFields({
    suiteSizes: settings.forms.suiteSizes,
    suiteTypes: settings.forms.suiteTypes,
    existingSizes: suites.map((s) => s.size),
    existingTypes: suites.map((s) => s.wetDry),
  });
  return (
    <>
      <PageHeading
        title="Suites"
        description={`Suite configurations shown on The Suites page. ${total} suites across ${suites.length} types.`}
      />
      <CollectionManager
        collection="suites"
        singular="suite type"
        items={JSON.parse(JSON.stringify(suites))}
        fields={fields}
        defaults={{ published: true }}
      />
    </>
  );
}
