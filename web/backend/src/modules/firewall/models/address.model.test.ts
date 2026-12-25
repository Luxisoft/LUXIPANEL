// SPDX-License-Identifier: AGPL-3.0-only
import { expect, it } from "vitest";
import { isIpOrCidr } from "./address.model.js";

it.each(["203.0.113.4", "203.0.113.0/24", "2001:db8::1", "2001:db8::/32"])("accepts %s", (value) => expect(isIpOrCidr(value)).toBe(true));
it.each(["", "any", "203.0.113", "203.0.113.4/33", "2001:db8::/129", "1.2.3.4/", "1.2.3.4/2/4", "1.2.3.4; id", "300.1.1.1"])("rejects %s", (value) => expect(isIpOrCidr(value)).toBe(false));
