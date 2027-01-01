const ASKS = /^(?:(?:open|show|manage|my|the) )?(?:integrations?|connected apps|connections|connect (?:my )?apps|features|turn (?:features|things|integrations) (?:on|off)(?: (?:and|or) (?:on|off))?)$/;
export const asksIntegrations = (input: string) => ASKS.test(input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' '));
