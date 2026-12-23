# Official e-invoice rules

These files are the rules that `check.js` runs on every e-invoice before it is given to the customer.
They are compiled, unchanged, from the XSLT in two packages on Maven Central.

| File | Rules | Version | Licence | Package |
|---|---|---|---|---|
| `en16931-cii.sef.json.gz` | EN 16931 for Cross Industry Invoice, by CEN/TC 434 | 1.3.17 | [EUPL 1.2](https://eupl.eu/1.2/en/) | `com.helger.phive.rules:phive-rules-en16931:5.1.4` |
| `br-fr-cii.sef.json.gz` | French rules (BR-FR, flux 2), by FNFE-MPE | 1.4.0.04 | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) | `com.helger.phive.rules:phive-rules-france:5.1.4` |

New versions come out about twice a year. To update, change the versions here and in
`scripts/build-rules.js`, download the two `.jar` files into one folder, and run:

    npx -p xslt3@2.7.0 -c "node scripts/build-rules.js <folder>"

The rules do not cover the PDF itself (PDF/A-3). After a change to `pdf.js`, check a few files with
the [Mustang](https://www.mustangproject.org/) validator.
