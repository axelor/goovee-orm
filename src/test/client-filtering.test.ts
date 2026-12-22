import { describe, expect, it } from "vitest";
import { WhereOptions } from "../client/types";
import { getTestClient } from "./client.utils";

import { Title } from "./db/models";

describe("client filtering tests", async () => {
  const client = await getTestClient();

  it("should filter record using 'NE' on boolean", async () => {
    const india = await client.country.create({
      data: {
        code: "IN",
        name: "India",
        isMember: true,
      },
    });

    const france = await client.country.create({
      data: {
        code: "FR",
        name: "France",
      },
    });

    const germany = await client.country.create({
      data: {
        code: "DE",
        name: "Germany",
      },
    });

    const memberCountries = await client.country.find({
      where: {
        isMember: {
          eq: true,
        },
      },
    });

    const nonMemberCountries = await client.country.find({
      where: {
        OR: [
          {
            isMember: { ne: true },
          },
          {
            isMember: { eq: null },
          },
        ],
      },
    });

    expect(memberCountries).toHaveLength(1);
    expect(nonMemberCountries).toHaveLength(2);
  });

  it("should filter decimal values", async () => {
    const US = await client.country.create({
      data: {
        code: "US",
        name: "United States",
        population: "33.23",
      },
    });
    const UK = await client.country.create({
      data: {
        code: "UK",
        name: "United Kingdom",
        population: "6.80",
      },
    });
    const CN = await client.country.create({
      data: {
        code: "CN",
        name: "China",
        population: "140.56",
      },
    });
    const found = await client.country.find({
      select: {
        code: true,
      },
      where: {
        population: {
          gt: "30",
        },
      },
    });
    expect(found).toHaveLength(2);
    expect(found.map((x) => x.code)).toContain("US");
    expect(found.map((x) => x.code)).toContain("CN");
  });

  it("should apply other conditions next to a null check on relation id", async () => {
    await client.contact.create({
      data: {
        firstName: "With",
        lastName: "Mr",
        title: { create: { code: "mr", name: "Mr" } },
      },
    });
    await client.contact.create({
      data: {
        firstName: "With",
        lastName: "Dr",
        title: { create: { code: "dr", name: "Dr" } },
      },
    });
    await client.contact.create({
      data: { firstName: "Without", lastName: "Title" },
    });

    const lastNames = async (title: WhereOptions<Title>) => {
      const contacts = await client.contact.find({
        where: { title },
        select: { lastName: true },
        orderBy: { lastName: "ASC" },
      });
      return contacts.map((contact) => contact.lastName);
    };

    expect(await lastNames({ id: { ne: null } })).toEqual(["Dr", "Mr"]);
    expect(await lastNames({ id: null })).toEqual(["Title"]);
    expect(await lastNames({ id: { ne: null }, name: "Mr" })).toEqual(["Mr"]);
    expect(
      await lastNames({
        id: { ne: null },
        OR: [{ name: "Dr" }, { name: null }],
      }),
    ).toEqual(["Dr"]);
    expect(await lastNames({ id: null, name: "Mr" })).toEqual([]);

    const updated = await client.contact.updateAll({
      set: { phone: "123" },
      where: { title: { id: { ne: null }, name: "Mr" } },
    });
    expect(Number(updated)).toBe(1);

    const updatedContacts = await client.contact.find({
      where: { phone: "123" },
      select: { lastName: true },
    });
    expect(updatedContacts.map((contact) => contact.lastName)).toEqual(["Mr"]);
  });
});
